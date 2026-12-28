/* The Alumni Globe at /globe/. It reads alumni responses as they come in and puts a pin on each person's city.
   Only people who can see alumni responses can open it (firestore.rules checks), and it follows what each alum chose for the map. */
import {initializeApp} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signOut} from 'firebase/auth';
import {getFirestore,collection,onSnapshot} from 'firebase/firestore';
import {geoOrthographic,geoPath,geoDistance,geoInterpolate,geoCentroid} from 'd3-geo';
import {feature} from 'topojson-client';
import {FB} from '../portal/setup.js';
import {atlas} from './places.js';
const $=i=>document.getElementById(i),el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const app=initializeApp(FB),auth=getAuth(app),db=getFirestore(app),calm=matchMedia('(prefers-reduced-motion:reduce)');
const COL=[['#e44729','#0b0b10'],['#f9b73a','#0b0b10'],['#b72b69','#fff'],['#f7c5c4','#0b0b10']],HOME=[-112,34];
let stop=null,P=[],map=null,find=null,sel=null,W=0,H=0,zoom=1,at=[...HOME],spin=!calm.matches,fly=null,dirty=true,running=false;
const proj=geoOrthographic().clipAngle(90).precision(.4),ctx=$('cv').getContext('2d'),path=geoPath(proj,ctx),MAX=24;
const load=async()=>{if(map)return;const[l,p]=await Promise.all(['land.json','places.txt'].map(async f=>{const r=await fetch('../globe/'+f);if(!r.ok)throw Error(f);return r}));const t=await l.json();map={land:feature(t,t.objects.land),borders:feature(t,t.objects.borders),states:feature(t,t.objects.states)};find=atlas(await p.text())};
/* What each person agreed to show. Without a name, the message is left out too, since people often sign those. */
const people=docs=>{const out=[],off={hid:0,near:[],lost:[]};docs.forEach(d=>{const r=d.data();if(r.map==='Leave me off the map'){off.hid++;return}const named=r.map==='Show my name',spot=find(r.city,r.state),place=[r.city,r.state].filter(Boolean).join(', '),p={id:d.id,name:named?r.name:'A SWEAR Alum',years:(r.years||[]).filter(y=>/^\d/.test(y)).join(', '),place,message:named?(r.message||'').trim():'',at:spot&&spot.at};if(!spot)off.lost.push(place);else{if(spot.near)off.near.push(place);out.push(p)}});return[out.sort((a,b)=>a.name.localeCompare(b.name)),off]};
const size=()=>{const b=$('stage').getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);W=b.width;H=b.height;$('cv').width=W*d;$('cv').height=H*d;ctx.setTransform(d,0,0,d,0,0);dirty=true};
const base=()=>Math.min(W,H)*.44;
const draw=()=>{proj.translate([W/2,H/2]).scale(base()*zoom).rotate([-at[0],-at[1]]);ctx.clearRect(0,0,W,H);const s=(o,c,w)=>{ctx.beginPath();path(o);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()};ctx.lineJoin='round';ctx.beginPath();path({type:'Sphere'});ctx.fillStyle='#014fa0';ctx.fill();ctx.beginPath();path(map.land);ctx.fillStyle='#b2b636';ctx.fill();s(map.borders,'#0b0b1059',1);if(zoom>1.3)s(map.states,'#0b0b1047',1);s({type:'Sphere'},'#0b0b10',4);pins()};
/* Pins that would overlap join into one with a number on it */
const pool=new Map;
const pins=()=>{const G=[],c=[at[0],at[1]];P.forEach((p,i)=>{if(geoDistance(p.at,c)>1.5)return;const[x,y]=proj(p.at),g=G.find(g=>Math.hypot(g.x-x,g.y-y)<36);g?g.p.push(p):G.push({x,y,p:[p],i})});const live=new Set;
 G.forEach(g=>{const k=g.p.map(p=>p.id).join('|'),n=g.p.length;live.add(k);let b=pool.get(k);if(!b){b=el('button',null,'pin'+(n>1?' many':''));b.type='button';const j=el('i',n>1?String(n):null),q=COL[g.i%COL.length];b.style.setProperty('--c',q[0]);b.style.setProperty('--t',q[1]);b.append(j);b.setAttribute('aria-label',n>1?n+' alumni near '+g.p[0].place:g.p[0].name+', '+g.p[0].place);b.onclick=()=>open(b.G);pool.set(k,b);$('pins').append(b)}b.G=g.p;b.classList.toggle('on',!!sel&&g.p.some(p=>sel.includes(p.id)));b.style.transform=`translate(${g.x-22}px,${g.y-56}px)`});
 pool.forEach((b,k)=>{if(!live.has(k)){if(b===document.activeElement)$('stage').focus({preventScroll:true});b.remove();pool.delete(k)}})};
const go=(to,z)=>{spin=false;const a=[...at],s=zoom,f=geoInterpolate(a,to),far=geoDistance(a,to);if(calm.matches){at=[...to];zoom=z;dirty=true;return}fly={t:performance.now(),d:500+far*700,f,s,z,dip:Math.min(1,far)}};
/* One person, or several in the same place, opens their card. A spread-out group zooms in first. */
const open=g=>{const mid=g.length>1?geoCentroid({type:'MultiPoint',coordinates:g.map(p=>p.at)}):g[0].at,wide=Math.max(...g.map(p=>geoDistance(p.at,mid)));if(g.length>1&&wide>.0015&&zoom<MAX*.9){go(mid,Math.min(MAX,Math.max(zoom*2,.16/wide)));return}sel=g.map(p=>p.id);card(g);go(mid,Math.max(zoom,3));};
const card=(g,quiet)=>{const c=$('card');c.replaceChildren(...g.map(p=>{const a=el('article'),h=el('h2',p.name);h.tabIndex=-1;a.append(h,el('p',p.place,'w'));if(p.years)a.append(el('p','On SWEAR '+p.years,'sm'));if(p.message)a.append(el('blockquote','“'+p.message.replace(/^["“]|["”]$/g,'')+'”'));return a}));const x=el('button','Close','x');x.type='button';x.onclick=()=>{sel=null;c.hidden=true;dirty=true};c.append(x);c.hidden=false;dirty=true;if(!quiet&&innerWidth<=860)c.scrollIntoView({block:'nearest',behavior:calm.matches?'auto':'smooth'})};
const show=docs=>{const[a,off]=people(docs);P=a;pool.forEach(b=>b.remove());pool.clear();const n=a.length;$('count').textContent=n?n+(n===1?' alum is':' alumni are')+' on the globe. Press a pin to read their message to the committee.':'No pins yet. One shows up each time an alum replies.';
 $('list').replaceChildren(...a.map(p=>{const l=el('li'),b=el('button',p.name);b.type='button';b.append(el('small',p.place));b.onclick=()=>{sel=[p.id];card([p]);go(p.at,Math.max(zoom,4))};l.append(b);return l}));
 const N=[];if(off.hid)N.push(off.hid+(off.hid===1?' person':' people')+' asked to be left off, so they aren’t shown.');if(off.near.length)N.push('We couldn’t find '+off.near.join(' or ')+', so that pin is in the middle of the state or country.');if(off.lost.length)N.push('We couldn’t place '+off.lost.join(' or ')+' on the globe.');$('notes').replaceChildren(...N.map(t=>el('p',t,'nt')));
 if(sel){const g=P.filter(p=>sel.includes(p.id));if(g.length)card(g,true);else{sel=null;$('card').hidden=true}}dirty=true};
let last=0;const tick=t=>{if(!running)return;const dt=Math.min(50,t-last);last=t;if(fly){const k=Math.min(1,(t-fly.t)/fly.d),e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;at=[...fly.f(e)];zoom=fly.s*Math.pow(fly.z/fly.s,e)*(1-.35*fly.dip*Math.sin(Math.PI*e));if(k===1)fly=null;dirty=true}else if(spin&&!document.hidden){at[0]=(at[0]+dt*.004+540)%360-180;dirty=true}if(dirty&&W){dirty=false;draw()}requestAnimationFrame(tick)};
const setZoom=z=>{fly=null;spin=false;zoom=Math.max(.9,Math.min(MAX,z));dirty=true};
/* Drag to turn, pinch or scroll to zoom */
const S=$('stage'),T=new Map;let moved=0,gap=0;S.tabIndex=-1;
S.addEventListener('pointerdown',e=>{if(e.target.closest('.zm'))return;T.set(e.pointerId,[e.clientX,e.clientY]);moved=0;gap=0});
S.addEventListener('pointermove',e=>{const o=T.get(e.pointerId);if(!o)return;const n=[e.clientX,e.clientY];moved+=Math.hypot(n[0]-o[0],n[1]-o[1]);if(moved<5&&T.size<2){return}T.set(e.pointerId,n);try{S.setPointerCapture(e.pointerId)}catch(x){}S.classList.add('drag');spin=false;fly=null;if(T.size>1){const[a,b]=[...T.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(gap)setZoom(zoom*d/gap);gap=d;return}const k=57.3/(base()*zoom);at=[(at[0]-(n[0]-o[0])*k/Math.max(.3,Math.cos(at[1]/57.3))+540)%360-180,Math.max(-85,Math.min(85,at[1]+(n[1]-o[1])*k))];dirty=true});
for(const n of['pointerup','pointercancel'])S.addEventListener(n,e=>{T.delete(e.pointerId);gap=0;if(!T.size)S.classList.remove('drag')});
S.addEventListener('click',e=>{if(moved>=5&&e.detail){e.stopPropagation();e.preventDefault()}},true);
S.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*(e.ctrlKey?.01:.0018)))},{passive:false});
$('zi').onclick=()=>go(at,Math.min(MAX,zoom*1.8));$('zo').onclick=()=>go(at,Math.max(1,zoom/1.8));new ResizeObserver(()=>{if(!$('view').hidden)size()}).observe(S);
/* Signing in */
const shut=()=>{if(stop)stop();stop=null;running=false;P=[];sel=null;pool.forEach(b=>b.remove());pool.clear();for(const i of['list','notes','card'])$(i).replaceChildren();$('card').hidden=true;$('count').textContent='';$('view').hidden=true;$('gate').hidden=false};
$('go').onclick=async()=>{$('err').textContent='';const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});try{await signInWithPopup(auth,p)}catch(e){if(!/closed-by-user|cancelled/.test(e.code||''))$('err').textContent=/popup-blocked/.test(e.code)?'Your browser blocked the sign-in window. Allow pop-ups for swearsdusd.org and try again.':'Sign-in didn’t work. Please try again.'}};
$('out').onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{shut();$('out').hidden=!u;$('go').textContent=u?'Use a Different Account':'Sign in with Google';if(!u){$('err').textContent='';return}$('err').textContent='Opening the globe…';try{await load()}catch(e){$('err').textContent='The map didn’t load. Please refresh the page.';return}if(auth.currentUser!==u)return;
 stop=onSnapshot(collection(db,'alumni'),q=>{if(auth.currentUser!==u)return;$('err').textContent='';if($('view').hidden){$('gate').hidden=true;$('view').hidden=false;at=[...HOME];zoom=1;spin=!calm.matches;size()}show(q.docs);if(!running){running=true;last=performance.now();requestAnimationFrame(tick)}},()=>{shut();$('err').textContent=(u.email||'This account')+' can’t open the globe yet. Ask a co-chair if you need access.'})});
