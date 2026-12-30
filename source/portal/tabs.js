import {$} from './ui.js';
/* The row of buttons at the top. Each one shows its own part of the portal, and everything without a button is on Home. People only get buttons for parts they can see. */
const TABS=[['home','Home',''],['inbox','Inbox','#pm'],['update','Send an Update','#su'],['attendance','Attendance','[data-u="checks"]'],['applications','Applications','[data-u="apps"]'],['alumni','Alumni','[data-u="alumni"]'],['views','Site Views','[data-u="views"],[data-u="act"]'],['clubs','Clubs','#cbs'],['myclub','My Club','#mc'],['manage','Manage','#mg']];
const STAY='.top,.tabs,#vw,#em,#ms,#pk-h,dialog,#we',parts=()=>[...$('app').children].filter(e=>!e.matches(STAY)),of=e=>(TABS.find(t=>t[2]&&e.matches(t[2]))||TABS[0])[0];
/* What to do when a button is pressed, like loading the mail. mail.js and sv.js fill these in. */
export const hooks={};
let cur='home',want=location.hash.slice(1),look=false;export const now=()=>cur;
export function tabs(preview=look){look=preview;const P=parts(),on=TABS.filter(([k])=>k==='home'||P.some(e=>of(e)===k&&!e.hidden)),has=k=>on.some(t=>t[0]===k);let moved='';
 if(want&&want!==cur&&has(want)&&!(look&&want==='inbox')){cur=moved=want}if(has(want))want='';if(!has(cur)||(look&&cur==='inbox'))cur='home';
 P.forEach(e=>e.classList.toggle('off',of(e)!==cur));const nav=$('tb');nav.hidden=on.length<2;
 const sig=on.map(t=>t[0]).join()+look;if(nav.dataset.s!==sig){nav.dataset.s=sig;nav.replaceChildren(...on.map(([k,t])=>{const b=document.createElement('button');b.type='button';b.dataset.t=k;b.dataset.x=k==='views'&&P.some(e=>e.dataset.u==='views'&&e.hidden)?'Activity':t;b.disabled=look&&k==='inbox';b.onclick=()=>go(k);return b}))}
 /* A number on the button when something's waiting. A section sets data-count. */
 nav.querySelectorAll('button').forEach(b=>{const n=P.find(e=>of(e)===b.dataset.t&&e.dataset.count),x=b.dataset.x+(n&&!look?' ('+n.dataset.count+')':'');if(b.textContent!==x)b.textContent=x;if(b.dataset.t===cur){if(!b.hasAttribute('aria-current')){b.setAttribute('aria-current','page');nav.scrollLeft=b.offsetLeft-(nav.clientWidth-b.offsetWidth)/2}}else b.removeAttribute('aria-current')});
 if(moved&&hooks[moved])hooks[moved]()}
export function go(k){if(k!==cur){cur=k;want='';tabs();if(!look)history.replaceState(null,'',k==='home'?location.pathname+location.search:'#'+k);scrollTo(0,0)}if(!look&&hooks[k])hooks[k]()}
/* Opens whichever button something lives under, so it can be scrolled to */
export const reveal=e=>{const p=e&&e.closest('#app>*');if(p&&!p.matches(STAY))go(of(p));return e};
export const shutTabs=()=>{if(cur!=='home')want=cur;cur='home';look=false;for(const k in hooks)delete hooks[k]};
