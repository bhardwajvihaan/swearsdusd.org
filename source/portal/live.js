import {initializeApp} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signOut} from 'firebase/auth';
import {getFirestore,doc,getDoc,setDoc,deleteDoc,addDoc,collection,query,orderBy,limit,where,onSnapshot,serverTimestamp,writeBatch} from 'firebase/firestore';
import {$,la,posts,show,home,manage,gate,pickers,chosen,unpick,pick,inbox,hey} from './ui.js';
import {openEditor,shut} from './ed.js';
import {openApply,shutApply,review,active,shutReview,window_,visit,REF,Q as AQ} from './ap.js';
import {check,checks,shutCheck,terms,roster} from './ck.js';
import {openAlumni,shutAlumni,alumni,Q as LQ} from './al.js';
import {level,people,shutPeople,tops} from './acc.js';
import {W,sig,words as loadWords,dress,lay,sorted,lister,layout,wording,shutSet,UNITS} from './set.js';
import {birthday,peek,shutFun} from './fun.js';
import {year,shutYear} from './year.js';
import {views,shutViews} from './sv.js';
import {sender,sendTo,shutSend} from './send.js';
import {outside,shutOut,book} from './out.js';
import {partners,shutMail} from './mail.js';
import {clubs,shutClubs,myClub,shutClub,clubReps,clubGroups,clubBook,askKeys,shutKeys,inClub} from './club.js';
import {tour,firstTime,shutTour,clubTour} from './tour.js';
import {tabs,go as goTab,reveal,shutTabs} from './tabs.js';
import {FB} from './setup.js';
import {openDoor,closeDoor,unproven} from './door.js';
import {notes,newsIn,tell,tellAll,mailbox,mailOn,shutNotes} from './note.js';
const app=initializeApp(FB);
const auth=getAuth(app),db=getFirestore(app),OWN='swear.sdusd@gmail.com';
let me=null,h={},k={},reps=[],off=[],why='',as=null;
/* What the signed-in person can do here. While previewing, what the other person could. */
const can=(x,n=1)=>level(as||me,x)>=n;
let sayT=0;const say=t=>{$('ms').textContent=t;clearTimeout(sayT);sayT=setTimeout(()=>{$('ms').textContent=''},8000)},stop=()=>{off.forEach(f=>f());off=[];me=as=null;h={};k={};reps=[];pub=[];mine=[];unpick()};
const put=d=>async p=>{try{await setDoc(doc(db,'portal',d),p,{merge:true});say('Saved.');tellAll(d)}catch(e){say('That didn’t save. Please try again.');return false}};
const save=put('meet');
const draw=()=>{if(!me)return;home(h);peek(can('meet')?h.dates:[]);if(can('meet',2))manage(h,save);
if(can('links',2))lister('lk-l',h.links||[],[['title','Name',80],['url','Link',600,'u']],a=>put('links')({links:a}),'Link');
if(can('guide',2)){const g=put('guide');lister('gu-a',(h.asks||[]).map(t=>({t})),[['t','What you ask',400,'a']],a=>g({asks:a.map(x=>x.t)}),'Item');lister('gu-w',h.people||[],[['name','Name',80],['role','What to ask them about',200]],a=>g({people:a}),'Person');lister('gu-t',h.teams||[],[['name','Team name',60],['what','What the team does',400,'a'],['leads','Led by',120]],a=>g({teams:a}),'Team')}
if(can('posts',2))pickers(reps,()=>words());if(can('people'))people(reps,{db,me,say,view});if(can('check',2))roster(reps,db);if(me.owner||me.reviewer)sendTo(reps);book(reps,clubGroups(),clubBook());clubReps(reps)};
/* Shows each part of the portal to the people who have it. The database refuses the rest on its own. */
const doors=()=>{const H=k.hide||[],u=(i,on)=>{const e=document.querySelector(`#app [data-u="${i}"]`);if(e)e.hidden=!on||H.includes(i)},n=can('posts')||mine.length>0,l=can('links'),g=can('guide');
u('next',can('meet'));u('dates',can('meet'));u('news',n||l);$('pse').hidden=!n;$('kse').hidden=!l;$('pse').parentElement.classList.toggle('one',!(n&&l));$('nw').hidden=!can('posts',2);u('contact',!can('inbox'));u('inbox',can('inbox'));$('pm').hidden=!can('mail');$('pm').classList.toggle('ro',!can('mail',2));$('ox').parentElement.hidden=!((as||me).owner||(as||me).reviewer);u('guide',g);u('teams',g);u('apps',can('apps'));u('checks',can('check'));u('alumni',can('alum'));u('act',can('act'));u('views',can('views'));(k.custom||[]).forEach(c=>u(c.id,true));
[['inbox','inbox'],['apps','apps'],['checks','check'],['alumni','alum']].forEach(([i,a])=>document.querySelector(`#app [data-u="${i}"]`).classList.toggle('ro',!can(a,2)));
$('ew').hidden=!can('site',2);$('rb').hidden=!(can('refer',2)&&taking);const M={people:1,look:2,meet:2,links:2,guide:2};let any=false;document.querySelectorAll('#mg>[data-a]').forEach(d=>{const a=d.dataset.a,on=can(a,M[a]);d.hidden=!on;any=any||on});$('fr').hidden=!can('people',2);const ch=(as||me).owner||(as||me).reviewer;$('ho').hidden=!ch;document.querySelectorAll('.ch').forEach(e=>{e.hidden=!ch});$('su').hidden=$('ox').hidden=!ch;$('cbs').hidden=!can('clubs');$('mg').hidden=!any||!!as;tabs(!!as)};
let taking=false;
/* Lets a co-chair look at the portal the way someone else has it. Nothing can be pressed while looking. */
const lock=on=>document.querySelectorAll('#app>*:not(#vw):not(#tb)').forEach(e=>{e.inert=on});
const view=m=>{as=m;$('vw').hidden=false;$('vw-t').textContent='This is what '+m.name+' sees with these settings.';$('nm').textContent='Hi, '+hey(m.name);doors();lay(k);feed();lock(true);scrollTo(0,0);$('vw-x').focus()};
$('vw-x').onclick=()=>{as=null;$('vw').hidden=true;lock(false);$('nm').textContent='Hi, '+me.name;doors();draw();feed();goTab('manage')};
const jump=a=>{const d=typeof a==='string'?document.querySelector(`#mg>[data-a="${a}"]`):a;d.open=true;reveal(d).scrollIntoView({block:'start'})};
const handover=()=>{const S=[['Give the new co-chairs access.','Open each person, choose Co-Chair, and press Save.','people'],['Set up everyone else.','Pick the new leadership together and press Make Leadership. Then pick anyone who has graduated and remove them.','people'],['Hand over the SWEAR Gmail.','It can always see and edit everything, and it’s the only account that can take away co-chair access. Change its password and recovery phone when you do.'],['Update the year.','Change the semester, graduating classes and alumni years.',document.querySelectorAll('#mg>[data-a="look"]')[1]],['Replace the meetings.','Add the new dates and check the Zoom link.',document.querySelectorAll('#mg>[data-a="meet"]')[1]],['Check the documents and teams.','Update the links, who to ask, and who leads each team.','links'],['Invite the graduates to the Alumni Board.','Add their emails in the Alumni section.',$('ax2')]];if(me.owner)S.splice(1,0,['Load the new year all at once.','Give Claude your lists and it fills in the people, meetings and teams for you. You can still do each step below by hand.',$('ow')]);$('ho-l').replaceChildren(...S.map(([t,x,a])=>{const l=document.createElement('li'),b=document.createElement('b');b.textContent=t+' ';l.append(b,x);if(a){const g=document.createElement('button');g.type='button';g.textContent='Take Me There';g.onclick=()=>a===$('ax2')?reveal(a).scrollIntoView():jump(a);l.append(g)}return l}))};
let pub=[],mine=[];
const feed=()=>{if(!me)return;const L=[...(can('posts')?pub:[]),...(as?mine.filter(p=>p.to.includes(as.id)):mine)].sort((a,b)=>b.t-a.t).slice(0,30).map(p=>({...p,when:new Date(p.t).toLocaleDateString('en-US',{month:'short',day:'numeric'}),tag:p.to?(can('posts',2)?'Private, to '+(p.to.length>3?p.to.length+' people':p.to.map(i=>(reps.find(r=>r.id===i)||{name:i}).name).join(', ')):'Just for You'):''}));newsIn([...(can('posts')?pub:[]),...mine.filter(p=>p.to.includes(me.id))],me);posts(L,can('posts',2)?p=>deleteDoc(doc(db,p.to?'notes':'posts',p.id)).catch(()=>say('That didn’t delete.')):null)};
const rows=s=>s.docs.map(d=>{const x=d.data();return{id:d.id,title:x.title,body:x.body,by:x.by||'SWEAR',to:x.to,t:x.at?+x.at.toDate():Date.now()}});
const ready=loadWords(db).then(()=>{dress(AQ,'a-');dress(LQ,'l-')});
/* One script, two pages: /portal/ for members and /apply/ for applicants */
const door=/^\/apply(\/|$)/.test(location.pathname);if(!door&&/^#apply$/.test(location.hash))location.replace('../apply/');
const paintDoor=async()=>{if(!door)return;await ready;const w=await window_(db);$('go').hidden=$('gx').hidden=!w.open&&!w.past;$('rnote').hidden=!REF||!w.open;$('gp').textContent='Represent your high school on San Diego Unified’s student-led mental health committee. '+(w.open?'Applications for '+W.term+' are due '+w.until.toLocaleDateString('en-US',{timeZone:'America/Los_Angeles',weekday:'long',month:'long',day:'numeric'})+' at 11:59 PM.':w.past?'Applications for '+W.term+' are closed. If you applied, you can sign in to see what you sent us.':w.bad?'':'Applications aren’t open right now. Follow @swear.sdusd on Instagram and we’ll post when they are.')};
if(door){$('in').dataset.m='apply';$('gh').textContent='Apply to SWEAR';$('gs').textContent='Use a personal email, not your stu.sandi.net one. It’s how we’ll reach you.';$('tg').textContent='Already a Member? Go to the Member Portal';$('tg').href='../portal/';paintDoor()}
$('ao').onclick=()=>signOut(auth);
/* /alumni/ is a third page, reached only by link */
const grad=/^\/alumni(\/|$)/.test(location.pathname);$('alo').onclick=$('clo').onclick=()=>signOut(auth);
/* /clubs/ is the fourth, for club leaders and members. It borrows the My Club section from the portal. */
const cub=/^\/clubs(\/|$)/.test(location.pathname);if(cub)$('cl-b').append($('mc'));
$('go').onclick=async()=>{$('err').textContent='';const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});try{await signInWithPopup(auth,p)}catch(e){if(!/closed-by-user|cancelled/.test(e.code||''))$('err').textContent=/different-credential/.test(e.code)?'You already have a password for that email. Press Sign in with Email.':/popup-blocked/.test(e.code)?'Your browser blocked the sign-in window. Allow pop-ups for swearsdusd.org and try again.':'Sign-in didn’t work. Please try again.'}};
openDoor(auth,OWN);
$('ew').onclick=()=>openEditor(db,me);
$('out').onclick=()=>signOut(auth);
const enter=async u=>{stop();shut();shutApply();shutReview();shutCheck();shutAlumni();shutPeople();shutSet();shutFun();shutNotes();shutYear();shutViews();shutSend();shutOut();shutMail();shutTabs();shutTour();shutClubs();shutClub();shutKeys();$('clp').hidden=true;$('vw').hidden=true;lock(false);if(!u){gate(why);why='';paintDoor();return}
await ready;if(auth.currentUser!==u)return;const wait=await unproven(u,OWN);if(auth.currentUser!==u)return;if(wait){why=wait;signOut(auth);return}closeDoor();const id=(u.email||'').toLowerCase(),own=id===OWN;let m=null,lost0=false;
if(grad){if(/@stu\.sandi\.net$/.test(id)){why='Please use a personal email instead of your stu.sandi.net one.';signOut(auth);return}$('in').hidden=$('app').hidden=true;scrollTo(0,0);openAlumni(db,u);return}
if(cub){const c=await inClub(db,id);if(auth.currentUser!==u)return;if(!c){let on=own;try{on=on||(await getDoc(doc(db,'members',id))).exists()}catch(e){}if(auth.currentUser!==u)return;if(on){location.href='../portal/';return}why=id+' isn’t in a club yet. Ask your club leader to invite you, or write to '+OWN+'.';signOut(auth);return}$('in').hidden=$('app').hidden=true;$('clp').hidden=false;$('cl-n').textContent='Hi, '+hey(c.name);scrollTo(0,0);$('tr-2').onclick=()=>tour('club','',$('clp'));firstTime('club','',$('clp'));let cT=0;myClub({db,me:{id,full:c.name},MAIL,token:()=>u.getIdToken(),say:t=>{$('cl-m').textContent=t;clearTimeout(cT);cT=setTimeout(()=>{$('cl-m').textContent=''},6000)},gone:()=>{if(auth.currentUser===u){why='You’re not in a club anymore. Write to '+OWN+' if that’s a mistake.';signOut(auth)}}});return}
try{if(!own){const s=await getDoc(doc(db,'members',id));if(s.exists())m=s.data()}}catch(e){lost0=true}
if(auth.currentUser!==u)return;
if(!own&&!m&&lost0){why='We couldn’t check your account. Please try again.';signOut(auth);return}
if(!own&&!m&&door){if(/@stu\.sandi\.net$/.test(id)){why='Please use a personal email instead of your stu.sandi.net one.';signOut(auth);return}$('in').hidden=true;$('app').hidden=true;scrollTo(0,0);openApply(db,u);return}
if(!own&&!m&&!door&&await inClub(db,id)){location.href='../clubs/';return}
if(!own&&!m){why=id+' isn’t on our rep list. Try the email you gave SWEAR, or write to '+OWN+'. If you want to join, press Apply Here.';signOut(auth);return}
me={id,name:own?'SWEAR':hey(m.name||u.displayName||'there'),full:own?'SWEAR':m.name,leader:own||m.leader===true,reviewer:!own&&m.reviewer===true,can:own?null:m.can||null,owner:own};if(door&&!(own&&location.hash==='#apply-test')){me=null;gate('');$('err').textContent='You’re signed in as '+id+', which is already a member account. To see the application as a new student, use a different email.';$('go').textContent='Use a Different Account';return}show(me);if(!own)visit(db,'member',id,m.name);
/* Moves the portal's details out of one shared document, so each part can be kept to the people who have it */
if(own)try{const o=await getDoc(doc(db,'portal','home')),n=await getDoc(doc(db,'portal','meet'));if(o.exists()&&!n.exists()){const d=o.data(),w=writeBatch(db);w.set(doc(db,'portal','meet'),{zoom:d.zoom||'',dates:d.dates||[]});w.set(doc(db,'portal','links'),{links:d.links||[]});w.set(doc(db,'portal','guide'),{asks:d.asks||[],people:d.people||[],teams:d.teams||[]});await w.commit()}else if(o.exists()&&n.exists())await deleteDoc(doc(db,'portal','home'))}catch(e){console.warn('Move:',e.code)}
if(!me||me.id!==id)return;taking=false;doors();handover();window_(db).then(w=>{if(me&&me.id===id){taking=w.open;doors()}});
/* Lets the SWEAR account try the real form, saving and all */
if(own&&location.hash==='#apply-test'){$('app').hidden=true;openApply(db,u)}
const lost=()=>{why='Your access has changed. Write to '+OWN+' if that’s a mistake.';signOut(auth)},on=(q,f)=>off.push(onSnapshot(q,f,()=>{}));
/* If someone changes your access while you're here, the page catches up by itself */
if(!own){const was=JSON.stringify([m.leader,m.reviewer,m.can]);off.push(onSnapshot(doc(db,'members',id),s=>{if(!s.exists())return lost();const x=s.data();if(JSON.stringify([x.leader,x.reviewer,x.can])!==was&&$('we').hidden)enter(u)},lost))}
const P=a=>level(me,a),rowsOf=s=>s.docs.map(d=>({id:d.id,...d.data()}));
on(doc(db,'portal','look'),s=>{k=s.data()||{};mailOn(k.mail);lay(k);terms(k);doors();if(P('look')===2)layout(k,db,say)});
[['meet'],['links'],['guide']].forEach(([a])=>{if(P(a))on(doc(db,'portal',a),async s=>{let d=s.data();if(!d){try{d=(await getDoc(doc(db,'portal','home'))).data()}catch(e){}if(!me||me.id!==id)return;d=d&&(a==='meet'?{zoom:d.zoom,dates:d.dates}:a==='links'?{links:d.links}:{asks:d.asks,people:d.people,teams:d.teams})}h={...h,...(d||{})};draw()})});
if(P('posts'))on(query(collection(db,'posts'),orderBy('at','desc'),limit(20)),s=>{pub=rows(s);feed()});
on(P('posts')===2?query(collection(db,'notes'),orderBy('at','desc'),limit(20)):query(collection(db,'notes'),where('to','array-contains',id)),s=>{mine=rows(s);doors();feed()});
if(P('people')||P('posts')===2||P('act'))on(collection(db,'members'),s=>{reps=rowsOf(s).sort((a,b)=>a.name.localeCompare(b.name));draw();feed()});
if(P('inbox'))on(query(collection(db,'asks'),orderBy('at','desc'),limit(50)),s=>inbox(s.docs.map(d=>{const x=d.data();return{id:d.id,...x,when:(x.at?x.at.toDate():new Date()).toLocaleDateString('en-US',{month:'short',day:'numeric'})}}),m=>{if(!can('posts',2)){location.href='mailto:'+m.from+'?subject='+encodeURIComponent('Re: '+m.topic);return}$('as').checked=true;$('pq').value='';pick(m.from);pickers(reps,words);$('nt').value=('Re: '+m.topic).slice(0,90);reveal($('nw')).scrollIntoView({block:'center'});$('nb').focus({preventScroll:true})},m=>deleteDoc(doc(db,'asks',m.id)).catch(()=>say('That didn’t delete.'))));
if(P('look')===2)wording(db,AQ,LQ,say);if(own)year({db,reps:()=>reps,now:()=>({h,k}),words:n=>{Object.assign(W,n);dress(AQ,'a-');dress(LQ,'l-');document.querySelectorAll('.trm').forEach(e=>{e.textContent=W.term});wording(db,AQ,LQ,say)}});if(P('refer')===2)refer(off);if(P('apps'))review(db,u,off);if(P('act'))active(db,off);if(P('views'))views(db);if(P('alum'))alumni(db,off);check(db,me,off);if(P('check'))checks(db,off);$('nz').value=$('nz').defaultValue=sig(me);topPick();const box={db,me,zoom:()=>h.zoom||'',say,MAIL,token:()=>u.getIdToken(),list:()=>reps.length>0,names:i=>i===OWN?'SWEAR':(reps.find(r=>r.id===i)||{name:i}).name};notes(box,off);if(P('clubs'))clubs(box,off,()=>book(reps,clubGroups(),clubBook()));$('tr-1').onclick=()=>tour('portal',me.name,$('app'));clubTour(me.name,$('app'));if(!/^#./.test(location.hash))firstTime('portal',me.name,$('app'));if(!own){myClub(box);askKeys(box,off,m.school)}birthday(db,me,off);if(me.owner||me.reviewer){mailbox(box,off);sender(box);sendTo(reps);outside(box,off)}if(P('mail'))partners(box);feed()};
onAuthStateChanged(auth,enter);
$('cf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('.btn'),p=$('cp'),x=$('cb').value.trim();if(!x)return;b.disabled=true;p.textContent='Sending…';
try{const d=await addDoc(collection(db,'asks'),{from:me.id,name:(me.full||me.id).slice(0,80),topic:$('co').value,body:x,at:serverTimestamp()});e.target.reset();p.textContent='Sent. We’ll get back to you soon.';
auth.currentUser.getIdToken().then(token=>fetch(MAIL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token,post:d.id,kind:'asks'})})).catch(()=>{})}
catch(_){p.textContent='That didn’t send. Please try again, or email '+OWN+'.'}b.disabled=false};
const on=(i,fn)=>$(i).onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('.btn');b.disabled=true;try{await fn();e.target.reset();if(i==='fz')$('za').value=h.zoom||''}catch(x){say(x.msg||'That didn’t save. Please try again.')}b.disabled=false};
/* Refer a friend: one invitation per person, whoever sends it */
const refer=off=>{const mine=me.id;off.push(onSnapshot(query(collection(db,'referrals'),where('from','==',mine)),s=>{const n=s.docs.map(d=>d.data().name);$('rm').textContent=n.length?'You’ve invited '+(n.length>1?n.slice(0,-1).join(', ')+' and '+n[n.length-1]:n[0])+'.':''},()=>{}))};
$('rb').onclick=()=>{$('rs').textContent='';$('rd').showModal()};$('rx').onclick=()=>$('rd').close();$('rd').onclick=e=>{if(e.target===$('rd'))$('rd').close()};
$('rf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('.btn'),p=$('rs'),name=$('rn').value.trim(),to=$('re').value.trim().toLowerCase();if(!name)return;if(/@stu\.sandi\.net$/.test(to)){p.textContent='Please use their personal email. School accounts often block outside mail.';return}if(to===me.id){p.textContent='That’s your own email.';return}
b.disabled=true;p.textContent='Sending…';const id=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(to)))].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,20);
try{await setDoc(doc(db,'referrals',id),{from:me.id,by:(me.full||me.id).slice(0,80),name,to,at:serverTimestamp()})}catch(x){p.textContent=x.code==='permission-denied'?'Someone has already referred them, so they have an invitation.':'That didn’t send. Please try again.';b.disabled=false;return}
try{const r=await(await fetch(MAIL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:await auth.currentUser.getIdToken(),post:id,kind:'refs'})})).json();
if(r.ok){e.target.reset();p.textContent='Sent! '+name+' has an invitation from you.'}else if(r.why==='already'){p.textContent='They already have an invitation.'}else{const a=document.createElement('a');a.href='https://swearsdusd.org/apply/?ref='+id;a.textContent=a.href;p.textContent=(r.why==='limit'?'We’ve hit today’s email limit':r.why==='closed'?'Applications just closed':'The email didn’t go out')+', but your referral is saved.'+(r.why==='closed'?'':' Text them this link: ');if(r.why!=='closed')p.append(a)}}catch(x){p.textContent='Your referral is saved, but we couldn’t confirm the email. Check with '+name+' that it arrived.'}b.disabled=false};
const bad=m=>{const e=new Error(m);e.msg=m;throw e};
const MAIL='@MAIL';
const some=()=>$('as').checked;
let topIs='';const topPick=()=>{topIs='';tops($('nh'),'nw-top','',v=>{topIs=v},'Usual')};
const words=()=>{$('nh').hidden=!$('ne').checked;const n=chosen(),m=$('ne').checked,one=n.length===1&&reps.find(r=>r.id===n[0]),b=$('nw').querySelector('.btn');$('pk').hidden=!some();if(n.length&&/^Pick/.test($('np').textContent))$('np').textContent='';
$('nl').textContent=some()?'Email this to them too':'Email this to everyone too';
b.textContent=some()?(m?'Send and Email ':'Send to ')+(one?one.name.split(' ').slice(0,/^(Ms|Mr|Mrs|Mx|Dr)\.? /.test(one.name)?2:1).join(' '):n.length?n.length+' People':'Them'):m?'Post and Email Everyone':'Post to Reps'};
$('ne').onchange=$('aa').onchange=$('as').onchange=words;
const byHand=(t,b,why,to,by)=>{const p=$('np'),a=document.createElement('a'),x=b.length>400?b.slice(0,400).replace(/\s+\S*$/,'')+'…':b;p.textContent=why+' ';a.textContent='Open it in Gmail and press Send';a.target='_blank';a.rel='noopener';a.href='https://mail.google.com/mail/?view=cm&fs=1&tf=1&to='+encodeURIComponent(to.length===1?to[0]:OWN)+(to.length===1?'':'&bcc='+encodeURIComponent(to.join(',')))+'&su='+encodeURIComponent('SWEAR: '+t)+'&body='+encodeURIComponent(t+'\n\n'+x+'\n\n'+by+'\n\nSee more in the portal: https://swearsdusd.org/portal/');p.append(a)};
$('nw').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('.btn'),p=$('np'),t=$('nt').value.trim(),x=$('nb').value.trim(),mail=$('ne').checked,by=$('nz').value.trim()||me.full,priv=some(),to=priv?chosen():reps.map(r=>r.id),kind=priv?'notes':'posts';if(!t||!x)return;
if(priv&&!to.length){p.textContent='Pick at least one person first.';return}
b.disabled=true;p.textContent=priv?'Sending…':'Posting…';let id;
try{id=(await addDoc(collection(db,kind),{title:t,body:x,by,top:topIs,at:serverTimestamp(),...(priv?{to}:{})})).id}catch(_){p.textContent='That didn’t go through. Please try again.';b.disabled=false;return}
e.target.reset();topPick();unpick();pickers(reps,words);
const inn=priv?'It’s in their portal':'It’s in the portal';
if(!mail){p.textContent=priv?'Sent to their portal.':'Posted to the portal.';b.disabled=false;return}
p.textContent=(priv?'Sent':'Posted')+'. Sending the email…';
try{const r=await(await fetch(MAIL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:await auth.currentUser.getIdToken(),post:id,kind})})).json();
if(r.ok)p.textContent=(priv?'Sent':'Posted')+' and emailed to '+r.count+(r.count===1?' person.':' people.');
else if(r.why==='limit')byHand(t,x,inn+', but today’s automatic email limit is used up.',to,by);
else if(r.why==='error')p.textContent=inn+', but the email may not have gone out. Check the Sent folder in the SWEAR Gmail before sending it again.';
else byHand(t,x,inn+', but the email didn’t go out.',to,by)}
catch(_){p.textContent=inn+'. We couldn’t confirm the email, so check the Sent folder in the SWEAR Gmail before sending it again.'}
b.disabled=false};
on('fr',async()=>{const L=$('ra').value.split('\n').map(x=>x.trim()).filter(Boolean).map(x=>x.split(',').map(y=>y.trim()));for(const [n,e] of L)if(!n||!/^[^\s@\/]+@[^\s@\/]+\.[^\s@\/]+$/.test(e||''))bad('Check this line: '+(n||'')+'. It should be name, email, school.');const w=writeBatch(db);for(const [n,e,s] of L)w.set(doc(db,'members',e.toLowerCase()),{name:n,school:s||''},{merge:true});const fresh=L.map(x=>x[1].toLowerCase()).filter(i=>!reps.some(r=>r.id===i));await w.commit();const t=L.length+(L.length===1?' person':' people')+' added.';say(t);if(fresh.length&&reps.length)tell('welcome',fresh).then(x=>say(t+' '+x))});
on('fz',()=>{const z=$('za').value.trim();if(!z.startsWith('https://'))bad('The link should start with https://');return save({zoom:z}).then(()=>{h.zoom=z})});
on('fd',()=>{const s=la($('da').value,$('db').value),e=la($('da').value,$('dc').value);if(e<=s)bad('The end time should be after the start.');return save({dates:[...(h.dates||[]),{start:s,end:e,zoom:$('dt').value==='1',note:$('dn').value.trim()}]})});

