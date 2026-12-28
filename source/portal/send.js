import {doc,setDoc} from 'firebase/firestore';
import {$,party} from './ui.js';
import {el,bt,seg} from './acc.js';
import {W,sig} from './set.js';
import {send,STYLE,card} from './note.js';
/* Send an Update: a card a co-chair writes for one person, a few, or everyone */
let S=null,R=[];const fresh=()=>({style:'congrats',all:false,to:new Set,q:'',title:'',body:'',by:'',mail:2,party:true,own:false,simple:false});
export const shutSend=()=>{S=null;R=[];for(const i of['sx-k','sx-w','sx-l','sx-p','sx-e','sx-c','sx-o'])$(i).replaceChildren();$('sx-f').reset();$('sx-s').textContent='';$('bw-f').reset()};
export const sendTo=reps=>{R=reps;if(S)list()};
const say=t=>{$('sx-s').textContent=t};
const who=()=>S.all?R.length:S.to.size;
const list=()=>{$('sx-q').hidden=$('sx-ql').hidden=S.all;const q=S.q.toLowerCase(),L=S.all?[]:R.filter(r=>S.to.has(r.id)||(q&&(r.name+' '+(r.school||'')).toLowerCase().includes(q))).sort((a,b)=>S.to.has(b.id)-S.to.has(a.id)||a.name.localeCompare(b.name)).slice(0,Math.max(8,S.to.size+8));
 $('sx-l').replaceChildren(...L.map(r=>{const l=el('label'),i=el('input');i.type='checkbox';i.checked=S.to.has(r.id);i.onchange=()=>{i.checked?S.to.add(r.id):S.to.delete(r.id);paint()};l.append(i,el('span',r.name));return l}));paint()};
const paint=()=>{const n=who();$('sx-n').textContent=S.all?'This goes to all '+n+' people in the portal.':n?n+(n===1?' person':' people')+' picked.':'No one picked yet.';$('sx-p').replaceChildren(card({style:S.style,title:S.title||STYLE[S.style][1],body:S.body||'Your message shows up here.',by:S.by}))};
const hint=()=>{$('sx-h').textContent=['They’ll see it the next time they open their portal.','The email only says there’s an update. They sign in to read it.','The email has your title and whole message, with a button to their portal.','The email has your title and whole message, and no button. It’s still in their portal too.'][S.mail];$('sx-o').hidden=!S.mail};
/* Confetti starts on for congratulations and off for the rest, until someone picks for themselves */
const conf=()=>$('sx-c').replaceChildren(seg('sx-conf','Add confetti?',[[1,'Yes'],[0,'No']],S.party?1:0,v=>{S.party=!!v;S.own=true;if(v)party()}));
export function sender(x){const{db,me}=x;S=fresh();S.by=sig(me);$('sx-b').value=S.by;$('sx-t').placeholder=STYLE.congrats[1];
 $('sx-k').replaceChildren(seg('sx-kind','What kind?',Object.entries(STYLE).map(([k,v])=>[k,v[0]]),S.style,v=>{S.style=v;$('sx-t').placeholder=STYLE[v][1];if(!S.own)S.party=v==='congrats';conf();paint()}));conf();
 $('sx-w').replaceChildren(seg('sx-who','Who’s it for?',[[0,'Specific People'],[1,'Everyone']],0,v=>{S.all=!!v;list()}));
 $('sx-e').replaceChildren(seg('sx-mail','Send an email too?',[[2,'Yes, Full Message and Portal Button'],[3,'Yes, Full Message, No Button'],[1,'Yes, but Keep It Private'],[0,'No']],2,v=>{S.mail=v;hint()}));
 $('sx-o').replaceChildren(seg('sx-look','Top of the email',[[0,'Colorful'],[1,'Simple']],0,v=>{S.simple=!!v}));hint();$('sx-q').oninput=()=>{S.q=$('sx-q').value.trim();list()};[['sx-t','title'],['sx-m','body'],['sx-b','by']].forEach(([i,k])=>{$(i).oninput=()=>{S[k]=$(i).value.trim();paint()}});list();
 $('sx-f').onsubmit=async e=>{e.preventDefault();const s=S;if(!who()){say('Pick at least one person.');$('sx-q').focus();return}if(!s.body){say('Write a message first.');$('sx-m').focus();return}const b=$('sx-f').querySelector('.btn');b.disabled=true;say('Sending…');const r=await send({to:s.all?['all']:[...s.to],style:s.style,title:s.title||STYLE[s.style][1],body:s.body,by:s.by,mail:s.mail,party:s.party,simple:s.simple});b.disabled=false;if(S!==s)return;say(r.text);if(!r.ok)return;S={...fresh(),style:s.style,party:s.party,own:s.own,simple:s.simple,by:s.by,mail:s.mail,all:s.all};$('sx-t').value=$('sx-m').value=$('sx-q').value='';list()};
 /* The birthday message, which everyone gets on their day */
 const fill=()=>{$('bw-m').value=W.bday||'';$('bw-m').placeholder=BDAY;$('bw-s').value=W.sign||'';$('bw-s').placeholder=SIGN;$('bw-e').checked=W.bmail!==false};fill();
 $('bw-f').onsubmit=async e=>{e.preventDefault();const b=$('bw-f').querySelector('.btn');b.disabled=true;const n={term:W.term,bday:$('bw-m').value.trim(),sign:$('bw-s').value.trim(),bmail:$('bw-e').checked};try{await setDoc(doc(db,'site','words'),n,{merge:true});Object.assign(W,n);fill();x.say('Saved.')}catch(z){x.say('That didn’t save. Please try again.')}b.disabled=false}}
export const SIGN='Your SWEAR Co-Chairs',BDAY='We’re so glad you’re part of SWEAR. Thank you for everything you bring to this committee. We hope today is full of people who love you, really good food, and at least one laugh that hurts your stomach.';
