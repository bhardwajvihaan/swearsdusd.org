import {doc,getDoc,setDoc,writeBatch,collection,query,where,orderBy,limit,onSnapshot,serverTimestamp} from 'firebase/firestore';
import {$,party} from './ui.js';
import {el,bt,seg} from './acc.js';
import {W} from './set.js';
/* Everything that can tell someone there's news. [title, what they read in the portal, where it takes them, name in settings] */
const K={elig:[()=>'You’re Eligible for '+W.term,()=>'We reviewed your attendance and you’re all set. Congratulations!','ek','Marked as eligible'],
checkin:[()=>'We Need a Check-In from You',()=>'You’ve missed several meetings, so please fill out the attendance form.','ck','Asked for a check-in, or reminded'],
cleared:[()=>'Your Attendance Check-In Is Closed',()=>'You don’t need to fill out the form anymore.','','Check-in removed'],
access:[()=>'Your Portal Access Changed',x=>x||'You may see new sections, or fewer than before.','','Role or access changed'],
welcome:[()=>'Welcome to the Member Portal',()=>'Meeting links, dates and everything you need are in here. Add your birthday at the bottom of the page.','','Added to the portal'],
board:[()=>'The Alumni Board Is Open for You',()=>'You can read and post notes now.','','Given Alumni Board access'],
meet:[()=>'Meeting Details Changed',()=>'Check the next meeting, the Zoom link and the upcoming dates.','next','Meetings or Zoom link changed'],
links:[()=>'Links and Documents Changed',()=>'Something was added or updated.','news','Links and documents changed'],
guide:[()=>'Teams and Expectations Changed',()=>'Take a look at the teams, who to ask, and what we ask of reps.','guide','Teams or expectations changed'],
test:[()=>'This Is a Test',()=>'If the email arrived, updates are working.','','']};
const ONE=['elig','checkin','cleared','access','welcome','board'],ALL=['meet','links','guide'],OFF=['cleared'];
let X=null,mail={},mine=[],all=[],news=[],seen=null,ready=false;
export const shutNotes=()=>{X=null;mail={};mine=[];all=[];news=[];seen=null;ready=false;$('nu').hidden=true;$('ub').hidden=true;$('em').hidden=true;if($('ud').open)$('ud').close();for(const i of['nu-l','ud-l','ml','ml-l'])$(i).replaceChildren()};
const on=k=>mail[k]==null?!OFF.includes(k):mail[k];
const post=async ids=>{try{return await(await fetch(X.MAIL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:await X.token(),kind:'notices',post:ids[0],ids})})).json()}catch(e){return{why:'lost'}}};
const how=(r,n)=>r.ok?(n===1?'They have a notice in their portal and an email.':'They have notices in their portals, and '+r.count+(r.count===1?' email':' emails')+' went out.'):r.why==='limit'?'It’s in their portal'+(n===1?'':'s')+', but there weren’t enough emails left today to tell '+(n===1?'them':'everyone')+'.':r.why==='already'?'They were already emailed about this today.':'It’s in their portal'+(n===1?'':'s')+', but we couldn’t confirm the email.';
/* Tells one or more people. Returns a sentence about what went out. */
export const tell=async(kind,to,extra)=>{const x=X;if(!x)return'';const L=[...new Set(to)].filter(i=>i&&i!==x.me.id).slice(0,100);if(!L.length)return'';const ids=[];try{const w=writeBatch(x.db);L.forEach(i=>{const r=doc(collection(x.db,'notices'));ids.push(r.id);w.set(r,{to:i,from:x.me.id,kind,title:K[kind][0]().slice(0,90),body:K[kind][1](extra).slice(0,300),at:serverTimestamp()})});await w.commit()}catch(e){return'We couldn’t add the notice to '+(L.length===1?'their portal.':'their portals.')}
 if(!on(kind)&&kind!=='test')return L.length===1?'They have a notice in their portal.':'They have notices in their portals.';if(X!==x)return'';return how(await post(ids),L.length)};
/* Changes for the whole committee share one notice a day, so adding five dates isn't five notices */
export const tellAll=async kind=>{const x=X;if(!x)return;const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'}).replace(/-/g,''),id=kind+day+x.me.id.replace(/[^a-z0-9]/g,'').slice(0,20);try{await setDoc(doc(x.db,'notices',id),{to:'all',from:x.me.id,kind,title:K[kind][0](),body:K[kind][1](),at:serverTimestamp()})}catch(e){return}if(X!==x||!x.list())return;
 $('ms').textContent='';$('em').hidden=false;$('em-t').textContent='Everyone has a notice in their portal. When you’re done making changes, you can email them too.';$('em-b').hidden=$('em-x').hidden=false;$('em-b').disabled=false;$('em-b').textContent='Email Everyone';$('em-x').textContent='Not Now';$('em-x').onclick=()=>{$('em').hidden=true};
 $('em-b').onclick=async()=>{$('em-b').disabled=true;$('em-t').textContent='Sending…';const r=await post([id]);$('em-t').textContent=r.ok?'Emailed '+r.count+' people.':r.why==='limit'?'There aren’t enough emails left today for everyone. Try again tomorrow, or post an announcement and send it from Gmail.':r.why==='already'?'You already emailed everyone about this today, so we didn’t send another.':'We couldn’t confirm the email went out. Check the Sent folder in the SWEAR Gmail.';$('em-b').hidden=true;$('em-x').textContent='Close'}};
const ms=a=>a&&a.toDate?+a.toDate():Date.now(),ago=t=>new Date(t).toLocaleString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const go=k=>{const u={ek:'ek',ck:'ck'}[k];if(k==='ek'){$('ek').hidden=false;party()}const e=u?$(u):document.querySelector(`#app [data-u="${k}"]`);if($('ud').open)$('ud').close();if(e&&e.offsetHeight)e.scrollIntoView({block:'start'})};
const paint=()=>{if(!X||!ready)return;const L=[...mine,...all].map(n=>({t:ms(n.at),title:n.title,body:n.body,to:(K[n.kind]||[])[2],own:n.from===X.me.id&&n.to==='all'})).concat(news.map(n=>({t:n.t,title:(n.to?'A Message for You: ':'New Announcement: ')+n.title,body:'',to:'news',post:1}))).sort((a,b)=>b.t-a.t).slice(0,40),fresh=L.filter(n=>!n.own&&(seen==null?!n.post:n.t>seen));
 const row=n=>{const l=el('li'),w=el('div');w.append(el('b',n.title));if(n.body)w.append(el('span',n.body));w.append(el('small',ago(n.t)));l.append(w);if(n.to)l.append(bt('Show Me',()=>go(n.to)));return l};
 $('ub').hidden=false;$('ub').textContent=fresh.length?'Updates ('+fresh.length+')':'Updates';$('nu').hidden=!fresh.length;$('nu-h').textContent=fresh.length===1?'You Have an Update':'You Have '+fresh.length+' Updates';$('nu-l').replaceChildren(...fresh.slice(0,5).map(row));$('ud-l').replaceChildren(...(L.length?L.map(row):[el('li','Nothing yet. When something changes for you, it shows up here.')]))};
export const newsIn=(L,me)=>{news=L.filter(p=>p.by!==me.full);paint()};
export function notes(x,off){X=x;const{db,me}=x,S=doc(db,'seen',me.id),got=q=>q.docs.map(d=>({id:d.id,...d.data()}));
 getDoc(S).then(s=>{if(X!==x)return;seen=s.exists()?ms(s.data().at):null;ready=true;paint()}).catch(()=>{if(X===x){ready=true;paint()}});
 off.push(onSnapshot(query(collection(db,'notices'),where('to','==',me.id)),q=>{mine=got(q);paint()},()=>{}));off.push(onSnapshot(query(collection(db,'notices'),where('to','==','all')),q=>{all=got(q);paint()},()=>{}));
 $('nu-b').onclick=async()=>{seen=Date.now();paint();try{await setDoc(S,{at:serverTimestamp()})}catch(e){}};$('ub').onclick=()=>$('ud').showModal();$('ud-x').onclick=()=>$('ud').close();$('ud').onclick=e=>{if(e.target===$('ud'))$('ud').close()}}
/* Settings: which updates also send an email, and what went out lately */
export const mailOn=m=>{mail=m||{}};
export function mailbox(x,off){const{db,say,names}=x,draw=()=>{$('ml').replaceChildren(...ONE.map(k=>seg('ml-'+k,K[k][3],[[0,'Portal Only'],[1,'Portal and Email']],on(k)?1:0,async v=>{mail={...mail,[k]:!!v};try{await setDoc(doc(db,'portal','look'),{mail},{merge:true});say('Saved.')}catch(e){say('That didn’t save. Please try again.')}})))};draw();
 off.push(onSnapshot(doc(db,'portal','look'),s=>{mail=(s.data()||{}).mail||{};if(!$('ml').contains(document.activeElement))draw()},()=>{}));
 off.push(onSnapshot(query(collection(db,'notices'),orderBy('at','desc'),limit(25)),q=>{const L=q.docs.map(d=>d.data());$('ml-l').replaceChildren(...(L.length?L.map(n=>{const l=el('li');l.append(el('span',n.title),el('small',(n.to==='all'?'Everyone':names(n.to))+', '+ago(ms(n.at))+', by '+names(n.from)));return l}):[el('li','Nothing has gone out yet.')]))},()=>{}));
 $('ml-t').hidden=!x.me.owner;$('ml-t').onclick=async()=>{const b=$('ml-t');b.disabled=true;say('Sending…');const r=doc(collection(db,'notices'));try{await setDoc(r,{to:x.me.id,from:x.me.id,kind:'test',title:K.test[0](),body:K.test[1](),at:serverTimestamp()});const z=await post([r.id]);say(z.ok?'Sent. Check the SWEAR inbox.':z.why==='limit'?'Today’s emails are used up.':'We couldn’t confirm that it sent.')}catch(e){say('That didn’t send.')}b.disabled=false}}
