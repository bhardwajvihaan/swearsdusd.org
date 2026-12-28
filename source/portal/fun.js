import {doc,setDoc,deleteDoc,onSnapshot} from 'firebase/firestore';
import {$,party} from './ui.js';
import {W} from './set.js';
import {keepBday,bdayOn} from './note.js';
import {SIGN,BDAY} from './send.js';
const Z='America/Los_Angeles',ymd=d=>new Date(d).toLocaleDateString('en-CA',{timeZone:Z}),MO=['January','February','March','April','May','June','July','August','September','October','November','December'];
export const shutFun=()=>{$('pk-h').hidden=true;$('bd-o').hidden=true;if($('bd').open)$('bd').close();$('bd-n').hidden=true;$('bd-s').textContent=''};
/* Birthdays are month and day only, and only the person can read their own */
export const birthday=(db,me,off)=>{const R=doc(db,'birthdays',me.id);let d='';$('bd-o').hidden=false;
 if(!$('bd-m').options.length){$('bd-m').append(new Option('Month',''),...MO.map((m,i)=>new Option(m,String(i+1).padStart(2,'0'))));$('bd-d').append(new Option('Day',''),...[...Array(31)].map((_,i)=>new Option(i+1,String(i+1).padStart(2,'0'))))}
 const today=()=>{const y=ymd(Date.now()),t=y.slice(5),leap=new Date(+y.slice(0,4),1,29).getMonth()===1;return!!d&&(d===t||(d==='02-29'&&t==='02-28'&&!leap))};
 const wish=()=>{const on=today();$('bd-n').hidden=!on;bdayOn(on);if(!on)return;$('bd-h').textContent='Happy Birthday, '+me.name+'!';$('bd-g').textContent=W.bday||BDAY;$('bd-by').textContent=W.sign||SIGN;const k='swearBdayOpen:'+me.id+':'+ymd(Date.now()).slice(0,4),show=v=>{$('bd-w').hidden=v;$('bd-v').hidden=!v};let seen=false;try{seen=localStorage.getItem(k)==='1'}catch(e){}show(seen);$('bd-z').onclick=()=>{try{localStorage.setItem(k,'1')}catch(e){}show(true);$('bd-g').focus({preventScroll:true});party()}};
 off.push(onSnapshot(R,s=>{d=s.exists()?s.data().d:'';$('bd-o').textContent=d?'Change My Birthday':'Add My Birthday';$('bd-r').hidden=!d;wish();keepBday(me.id,d)},()=>{}));
 $('bd-c').onclick=party;$('bd-o').onclick=()=>{$('bd-m').value=d.slice(0,2);$('bd-d').value=d.slice(3);$('bd-s').textContent='';$('bd').showModal()};$('bd-x').onclick=()=>$('bd').close();$('bd').onclick=e=>{if(e.target===$('bd'))$('bd').close()};
 $('bd-f').onsubmit=async e=>{e.preventDefault();const m=$('bd-m').value,x=$('bd-d').value;if(!m||!x||new Date(2024,+m-1,+x).getMonth()!==+m-1){$('bd-s').textContent='Pick a real month and day.';return}try{await setDoc(R,{d:m+'-'+x});$('bd').close()}catch(z){$('bd-s').textContent='That didn’t save. Please try again.'}};
 $('bd-r').onclick=async()=>{try{await deleteDoc(R);$('bd').close()}catch(z){$('bd-s').textContent='That didn’t work. Please try again.'}}};
/* On meeting days the hand looks up from the bottom of the screen */
let gone='';addEventListener('scroll',()=>$('pk-h').classList.toggle('dn',scrollY>240),{passive:true});export const peek=dates=>{const now=Date.now(),n=(dates||[]).map(e=>({s:+new Date(e.start),e:+new Date(e.end),z:e.zoom})).filter(e=>ymd(e.s)===ymd(now)&&e.e>now).sort((a,b)=>a.s-b.s)[0],t=n&&new Date(n.s).toLocaleTimeString('en-US',{timeZone:Z,hour:'numeric',minute:'2-digit'}).replace(/:00| [AP]M/g,'');$('pk-h').hidden=!n||gone===ymd(now);if(!n)return;$('pk-t').textContent=n.s<=now?'We’re meeting right now!':'See you at '+t+'.';$('pk-h').onclick=()=>{gone=ymd(now);$('pk-h').hidden=true}};
