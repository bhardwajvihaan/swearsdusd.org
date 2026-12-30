import {collection,query,where,documentId,getDocs} from 'firebase/firestore';
import {$} from './ui.js';
import {el,seg} from './acc.js';
import {hooks} from './tabs.js';
/* Site Views. The numbers come from count.js, one small document of totals per day. */
const day=n=>new Date(Date.now()-n*864e5).toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'}),nice=(d,o={month:'short',day:'numeric'})=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...o});
const PAGES=[['main','Main Site'],['apply','Apply'],['alumni','Alumni'],['portal','Member Portal'],['clubs','Clubs']],FROM=[['ig','Instagram'],['google','Google Search'],['direct','Typed It In or Tapped a Shared Link'],['other','Other Websites']],ON=[['phone','Phone or Tablet'],['desk','Computer']];
const sum=(d,L)=>L.reduce((a,[k])=>a+(d[k]||0),0),num=n=>n.toLocaleString('en-US'),few=(n,a)=>num(n)+' '+a+(n===1?'':'s');
let span=7,run=0;
export const shutViews=()=>{run++;span=7;for(const i of['sv-r','sv-n','sv-c','sv-b','sv-t'])$(i).replaceChildren();$('sv-w').textContent=''};
const paint=days=>{const all={};days.forEach(([,d])=>Object.entries(d).forEach(([k,v])=>{all[k]=(all[k]||0)+v}));
 $('sv-n').replaceChildren(...[[sum(all,FROM),'Visitors'],[sum(all,PAGES),'Page Views'],[all.go||0,'Pressed Apply']].map(([n,l])=>{const d=el('div');d.append(el('b',num(n)),el('span',l));return d}));
 const top=Math.max(1,...days.map(([,d])=>sum(d,FROM))),c=$('sv-c'),tip=el('p',null,'tip');c.hidden=span===1;
 const rest=()=>{tip.textContent='Most in a day: '+few(Math.max(...days.map(([,d])=>sum(d,FROM))),'visitor')+'. Pick a bar to see that day.'};rest();
 const bars=el('div',null,'bars');days.forEach(([i,d])=>{const n=sum(d,FROM),b=el('button'),f=el('i');b.type='button';b.setAttribute('aria-label',nice(i)+': '+few(n,'visitor')+', '+few(sum(d,PAGES),'page view'));f.style.height=(n?Math.max(3,n/top*100):0)+'%';b.append(f);b.onmouseenter=b.onfocus=b.onclick=()=>{tip.textContent=nice(i,{weekday:'long',month:'long',day:'numeric'})+': '+few(n,'visitor')+', '+few(sum(d,PAGES),'page view')};b.onmouseleave=b.onblur=rest;bars.append(b)});
 const ax=el('div',null,'axs');ax.append(el('span',nice(days[0][0])),el('span','Today'));c.replaceChildren(el('h3','Visitors by Day'),tip,bars,ax);
 $('sv-b').replaceChildren(...[['Pages Opened',PAGES],['Where Visitors Came From',FROM],['What They Used',ON]].map(([t,L])=>{const w=el('div'),u=el('ul'),m=Math.max(1,...L.map(([k])=>all[k]||0));L.forEach(([k,l])=>{const i=el('li'),r=el('div'),f=el('i');r.append(el('span',l),el('b',num(all[k]||0)));f.style.width=(all[k]||0)/m*100+'%';i.append(r,f);u.append(i)});w.append(el('h3',t),u);return w}));
 const tb=el('table'),hd=el('tr');['Day','Visitors','Page Views','Pressed Apply'].forEach(x=>{const h=el('th',x);h.scope='col';hd.append(h)});tb.append(hd);[...days].reverse().forEach(([i,d])=>{const r=el('tr'),h=el('th',nice(i));h.scope='row';r.append(h,...[sum(d,FROM),sum(d,PAGES),d.go||0].map(n=>el('td',num(n))));tb.append(r)});$('sv-t').replaceChildren(tb)};
export async function views(db){const me=++run,pick=()=>$('sv-r').replaceChildren(seg('sv','Show',[[1,'Today'],[7,'Last 7 Days'],[30,'Last 30 Days']],span,v=>{span=v;load()}));
 const load=async()=>{const ids=Array.from({length:span},(_,i)=>day(span-1-i));try{const q=await getDocs(query(collection(db,'views'),where(documentId(),'>=',ids[0])));if(me!==run||ids.length!==span)return;const got=Object.fromEntries(q.docs.map(d=>[d.id,d.data()]));$('sv-w').textContent='';paint(ids.map(i=>[i,got[i]||{}]))}catch(e){if(me===run)$('sv-w').textContent='The numbers didn’t load. Please refresh the page.'}};
 pick();load();hooks.views=()=>load()}
