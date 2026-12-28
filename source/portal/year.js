import {doc,writeBatch} from 'firebase/firestore';
import {$,la} from './ui.js';
import {el,bt,AREAS} from './acc.js';
import {W,extra} from './set.js';
import {tell,forget} from './note.js';
/* What a co-chair pastes into Claude. It holds no one's details, only the shape of the file. */
const ASK=`I'm setting up the member portal for SWEAR, San Diego Unified's student-led mental health committee, for a new year. Please turn the lists I give you into one setup file.

How to do it:
- Reply with one JSON code block and nothing else inside it. Put any questions or notes for me outside the block.
- Only use what I give you. Don't make up names, emails, dates or links. If something is missing or unclear, ask me first.
- Leave out any part I didn't give you. Parts you leave out stay the way they are in the portal.
- Any list you do include replaces the whole list in the portal, so include every item. "members" is different: people who aren't in it stay unless I choose to remove them.
- Use personal emails, not ones ending in @stu.sandi.net. Tell me if someone only has a school one.

The format, with every part you can use:
{
  "members": [
    { "name": "Jordan Lee", "email": "jordan@example.com", "school": "Lincoln High School", "role": "rep" }
  ],
  "zoom": "https://...",
  "meetings": [
    { "date": "2027-09-14", "start": "18:00", "end": "19:00", "zoom": true, "note": "" }
  ],
  "links": [ { "title": "Constitution", "url": "https://..." } ],
  "expectations": [ "One sentence for each thing we ask of reps." ],
  "whoToAsk": [ { "name": "Jordan Lee", "role": "Attendance" } ],
  "teams": [ { "name": "Clubs", "what": "What the team does.", "leads": "Jordan Lee" } ],
  "semester": "Fall 2027",
  "graduatingClasses": [ "2028", "2029", "2030", "2031" ]
}

Details:
- "role" is "rep", "leadership" or "co-chair". Leadership can post announcements and edit most of the portal. Co-chair can see and change everything, so only use it for co-chairs and the advisor.
- Times are 24-hour San Diego time. "zoom" is false for in-person meetings, and "note" is the place.
- "graduatingClasses" are the classes that can apply.

Here are my lists:
`;
const KNOWN=['members','zoom','meetings','links','expectations','whoToAsk','teams','semester','graduatingClasses','alumniYears','schools','questions','layout','kind','saved'],ROLES={rep:0,leadership:1,'co-chair':2},Z='America/Los_Angeles',str=v=>typeof v==='string'?v.trim():'',num=(n,a,b)=>n+' '+(n===1?a:b||a+'s'),day=i=>new Date(i).toLocaleDateString('en-CA',{timeZone:Z}),clock=i=>new Date(i).toLocaleTimeString('en-GB',{timeZone:Z,hour:'2-digit',minute:'2-digit'}),roleOf=m=>m.reviewer?'co-chair':m.leader?'leadership':'rep';
/* Reads what was pasted, and lists everything wrong in words someone can act on */
export const readFile=(raw,reps)=>{const bad=[],out={};let d;const a=raw.indexOf('{'),b=raw.lastIndexOf('}');try{d=JSON.parse(raw.slice(a,b+1))}catch(e){return{bad:['We couldn’t read that. Copy the whole code block Claude gave you, from the first { to the last }.']}}
 if(!d||typeof d!=='object'||Array.isArray(d))return{bad:['We couldn’t read that. Ask Claude to use the format from the instructions.']};
 Object.keys(d).forEach(k=>{if(!KNOWN.includes(k))bad.push('We don’t know what “'+k.slice(0,40)+'” is. Ask Claude to use only the parts in the instructions.')});
 const list=(k,max,f)=>{if(d[k]==null)return;if(!Array.isArray(d[k])){bad.push('“'+k+'” should be a list.');return}if(d[k].length>max){bad.push('“'+k+'” has more than '+max+' items.');return}const o=d[k].map((x,i)=>f(x&&typeof x==='object'?x:x,i));if(o.every(x=>x!=null))out[k]=o},need=(x,keys,k,i,max=600)=>{const o={};for(const y of keys){o[y]=str(x&&x[y]);if(!o[y]||o[y].length>max){bad.push('Number '+(i+1)+' in “'+k+'” '+(o[y]?'has a “'+y+'” that’s too long.':'is missing its “'+y+'”.'));return null}}return o};
 const seen=new Set;list('members',300,(x,i)=>{const n=str(x&&x.name),e=str(x&&x.email).toLowerCase(),r=x&&x.role==null?null:str(x&&x.role).toLowerCase(),who=n||'Person '+(i+1);if(!n||n.length>80){bad.push(who+' needs a name of 80 letters or fewer.');return null}if(!/^[^\s@\/,;<>]+@[^\s@\/,;<>]+\.[^\s@\/,;<>]+$/.test(e)){bad.push(who+' needs a real email address.');return null}if(/@stu\.sandi\.net$/.test(e)&&!/backup/.test(str(d.kind))&&!reps.some(m=>m.id===e)){bad.push(who+' has a school email. The portal needs a personal one.');return null}if(e==='swear.sdusd@gmail.com'){bad.push('Take the SWEAR account out of the member list. It always has access.');return null}if(seen.has(e)){bad.push(e+' is on the list twice.');return null}seen.add(e);if(r!=null&&!(r in ROLES)){bad.push(who+' has a role we don’t know. Use rep, leadership or co-chair.');return null}
  const old=reps.find(m=>m.id===e),role=r||(old?roleOf(old):'rep'),m={name:n,school:x.school==null&&old?old.school||'':str(x.school).slice(0,80)};if(role!=='rep')m.leader=true;if(role==='co-chair')m.reviewer=true;else{let can=null;if(x.access&&typeof x.access==='object'){can={};AREAS.forEach(([k])=>{if([0,1,2].includes(x.access[k]))can[k]=x.access[k]})}else if(old&&roleOf(old)===role&&old.can)can=old.can;if(can&&Object.keys(can).length)m.can=can}return{id:e,m}});
 list('meetings',200,(x,i)=>{const t=str(x&&x.date),s=str(x&&x.start),e=str(x&&x.end),n='Meeting '+(i+1)+(t?' ('+t+')':'');if(!/^\d{4}-\d\d-\d\d$/.test(t)||isNaN(new Date(t+'T12:00:00Z'))||new Date(t+'T12:00:00Z').toISOString().slice(0,10)!==t){bad.push(n+' needs a real date, like 2027-09-14.');return null}if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(e)||e<=s){bad.push(n+' needs a start and a later end, like 18:00 and 19:00.');return null}return{start:la(t,s),end:la(t,e),zoom:x.zoom!==false,note:str(x.note).slice(0,60)}});
 const url=(u,n)=>{if(/^https:\/\/\S+$/.test(u))return true;bad.push(n+' needs a link that starts with https://.');return false};
 list('links',60,(x,i)=>{const o=need(x,['title','url'],'links',i);return o&&url(o.url,'“'+o.title+'”')?o:null});list('whoToAsk',40,(x,i)=>need(x,['name','role'],'whoToAsk',i,200));list('teams',30,(x,i)=>need(x,['name','what','leads'],'teams',i,400));
 list('expectations',40,(x,i)=>{const t=str(x);if(!t||t.length>400){bad.push('Number '+(i+1)+' in “expectations” should be one sentence.');return null}return t});['graduatingClasses','alumniYears','schools'].forEach(k=>list(k,k==='schools'?80:14,x=>{const t=String(x??'').trim();if(!t||t.length>80){bad.push('“'+k+'” has an empty or very long item.');return null}return t}));
 ['graduatingClasses','alumniYears','schools'].forEach(k=>{if(out[k]&&!out[k].length)bad.push('“'+k+'” can’t be empty.')});
 if(d.zoom!=null){const z=str(d.zoom);if(url(z,'The Zoom meeting'))out.zoom=z}if(d.semester!=null){const t=str(d.semester);if(!t||t.length>40)bad.push('“semester” should be short, like Fall 2027.');else out.semester=t}
 if(d.questions&&typeof d.questions==='object'&&!Array.isArray(d.questions))out.questions=Object.fromEntries(Object.entries(d.questions).filter(([k,v])=>/^[al]-\w+$/.test(k)&&typeof v==='string'&&v.length<=500));if(d.layout&&typeof d.layout==='object'&&!Array.isArray(d.layout))out.layout=d.layout;
 if(!bad.length&&!Object.keys(out).length)bad.push('There’s nothing in that file to load.');return{bad,out}};
const backup=x=>{const{h,k}=x.now(),o={kind:'SWEAR portal backup',saved:new Date().toISOString(),members:x.reps().map(m=>({name:m.name,email:m.id,school:m.school||'',role:roleOf(m),...(m.can&&!m.reviewer?{access:m.can}:{})})),...(h.zoom?{zoom:h.zoom}:{}),meetings:(h.dates||[]).map(e=>({date:day(e.start),start:clock(e.start),end:clock(e.end),zoom:!!e.zoom,note:e.note||''})),links:h.links||[],expectations:h.asks||[],whoToAsk:h.people||[],teams:h.teams||[],semester:W.term};if(W.grads)o.graduatingClasses=W.grads;if(W.years)o.alumniYears=W.years;if(W.schools)o.schools=W.schools;if(W.q&&Object.keys(W.q).length)o.questions=W.q;if(Object.keys(k).length)o.layout=k;
 const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o,null,1)],{type:'application/json'}));a.download='SWEAR Portal Backup '+day(Date.now())+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)};
export const shutYear=()=>{$('sa').value='';$('yr-p').replaceChildren();$('yr-s').textContent='';$('yr-c').hidden=true};
export function year(x){const say=t=>{$('yr-s').textContent=t},clear=()=>$('yr-p').replaceChildren();
 $('yr-i').onclick=async()=>{try{await navigator.clipboard.writeText(ASK);say('Copied. Paste it into Claude, then add your lists under it.');$('yr-c').hidden=true}catch(e){$('yr-c').hidden=false;$('yr-c').value=ASK;$('yr-c').focus();$('yr-c').select();say('Copy the text in the box, then paste it into Claude.')}};
 $('yr-b').onclick=()=>{backup(x);say('Your backup is downloading. Keep it somewhere private, because it has everyone’s emails and the Zoom link.')};
 $('yr-f').onchange=async()=>{const f=$('yr-f').files[0];$('yr-f').value='';if(!f)return;if(f.size>2e6){say('That file is too big to be a portal backup.');return}$('sa').value=await f.text();$('fs').requestSubmit()};$('sa').oninput=()=>{clear();say('')};
 $('fs').onsubmit=e=>{e.preventDefault();clear();const reps=x.reps(),{bad,out:o}=readFile($('sa').value,reps),P=$('yr-p');if(!reps.length){say('Give the portal a moment to load, then try again.');return}
  if(bad.length){say('');P.append(el('h3',bad.length===1?'One Thing to Fix':bad.length+' Things to Fix'),el('p','Nothing has changed. Send this list to Claude and ask for a new file.'));const u=el('ul');bad.slice(0,30).forEach(t=>u.append(el('li',t)));P.append(u);const r=el('div',null,'rw');r.append(bt('Copy This List',async()=>{try{await navigator.clipboard.writeText('Please fix these and give me the whole file again:\n'+bad.map(t=>'- '+t).join('\n'));say('Copied.')}catch(z){say('Select the list and copy it.')}}));P.append(r);return}
  const {h}=x.now(),same=(m,n)=>JSON.stringify([m.name,m.school||'',roleOf(m),m.reviewer?{}:m.can||{}])===JSON.stringify([n.name,n.school||'',roleOf(n),n.reviewer?{}:n.can||{}]),add=[],chg=[],ups=[];(o.members||[]).forEach(n=>{const m=reps.find(r=>r.id===n.id);if(!m)add.push(n);else if(!same(m,n.m))chg.push(n);if((!m||!m.reviewer)&&n.m.reviewer)ups.push(n.m.name)});
  const left=o.members?reps.filter(r=>!o.members.some(n=>n.id===r.id)):[],go=left.filter(r=>!r.reviewer),down=chg.filter(n=>{const m=reps.find(r=>r.id===n.id);return m.reviewer&&!n.m.reviewer}).map(n=>n.m.name);
  P.append(el('h3','Here’s What Will Change'));const u=el('ul'),names=L=>L.length>12?L.slice(0,12).join(', ')+' and '+(L.length-12)+' more':L.join(', '),li=(t,s)=>{const l=el('li');l.append(el('b',t));if(s)l.append(el('span',s));u.append(l)};
  if(o.members){if(add.length)li(num(add.length,'person','people')+' added',names(add.map(n=>n.m.name)));if(chg.length)li(num(chg.length,'person','people')+' changed',names(chg.map(n=>n.m.name)));if(!add.length&&!chg.length)li('No changes to people')}
  if(ups.length)li('New co-chair access',names(ups)+' will be able to see and change everything.');if(down.length)li('Losing co-chair access',names(down));
  const rep=(k,was,a,b)=>{if(o[k])li('New list of '+(b||a+'s'),num(o[k].length,a,b)+' will replace the '+was+' there now.')};rep('meetings',(h.dates||[]).length,'meeting');if(o.zoom)li(o.zoom===h.zoom?'Same Zoom link':'New Zoom link');rep('links',(h.links||[]).length,'link');rep('expectations',(h.asks||[]).length,'expectation');rep('whoToAsk',(h.people||[]).length,'person to ask','people to ask');rep('teams',(h.teams||[]).length,'team');
  if(o.semester)li('Applications are for '+o.semester);if(o.graduatingClasses)li('Classes that can apply',o.graduatingClasses.join(', '));if(o.alumniYears)li('Alumni years updated');if(o.schools)li('School list updated');if(o.questions)li('Question wording updated');if(o.layout)li('Portal layout restored');P.append(u);
  const box=(t,s,off)=>{const l=el('label',null,'ck'),i=el('input'),w=el('span',t);i.type='checkbox';i.disabled=!!off;if(s)w.append(el('small',s));l.append(i,w);P.append(l);return i};
  const rm=go.length?box('Remove the '+num(go.length,'person','people')+' who '+(go.length===1?'isn’t':'aren’t')+' in this file',names(go.map(r=>r.name))+(left.length>go.length?'. Anyone with co-chair access stays, so remove them by hand if you need to.':'')):null,wl=add.length?box('Email the new people a welcome','It tells them they’re on the portal and how to sign in.'+(add.length>90?' Gmail only allows about 100 a day, so not everyone would get it.':'')):null;
  P.append(el('p','A backup of what’s there now downloads first, in case you need to go back.'));const r=el('div',null,'rw'),b=bt('Load It',async()=>{b.disabled=true;say('Loading…');backup(x);const{db}=x,w=writeBatch(db),D=(...p)=>doc(db,...p);[...add,...chg].forEach(n=>w.set(D('members',n.id),n.m));if(rm&&rm.checked)go.forEach(m=>w.delete(D('members',m.id)));
   const mt={};if(o.meetings)mt.dates=o.meetings;if(o.zoom)mt.zoom=o.zoom;if(Object.keys(mt).length)w.set(D('portal','meet'),mt,{merge:true});if(o.links)w.set(D('portal','links'),{links:o.links});const g={};if(o.expectations)g.asks=o.expectations;if(o.whoToAsk)g.people=o.whoToAsk;if(o.teams)g.teams=o.teams;if(Object.keys(g).length)w.set(D('portal','guide'),g,{merge:true});if(o.layout)w.set(D('portal','look'),o.layout);
   const ws=o.semester||o.graduatingClasses||o.alumniYears||o.schools||o.questions;let n=null;if(ws){n={...extra(),term:o.semester||W.term,q:o.questions||W.q||{}};[['grads','graduatingClasses'],['years','alumniYears'],['schools','schools']].forEach(([a,c])=>{const v=o[c]||W[a];if(v)n[a]=v});w.set(D('site','words'),n)}
   try{await w.commit()}catch(z){say('That didn’t load, and nothing changed. Please try again.');b.disabled=false;return}if(n)x.words(n);if(rm&&rm.checked)forget(go.map(m=>m.id));const mail=wl&&wl.checked;$('sa').value='';clear();say('Loaded. '+(mail?'Sending the welcome emails…':'Everyone sees the changes now.'));if(mail){const t=await tell('welcome',add.map(q=>q.id));say('Loaded. '+t)}},'btn');r.append(b,bt('Cancel',()=>{clear();say('Nothing changed.')}));P.append(r);say('Nothing has changed yet.');P.scrollIntoView({block:'nearest'})}}
