import {$,party,warmParty} from './ui.js';
import {go,now,hooks} from './tabs.js';
/* The first-time tour. The camera zooms in on each real button, one at a time, and only shows what this person can use.
   It plays once for each person on each device, even if they were already signed in. Take the Tour, at the bottom of the page, plays it again. */
const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const tab=k=>()=>document.querySelector(`#tb [data-t="${k}"]`);
const PORTAL=[[()=>$('zm'),'Join Every Meeting Here','When it’s time, press this and you’re in. All the dates for the year are further down the page.'],
[()=>$('ub'),'Your Updates','When something changes for you, it shows up here first.'],
[()=>$('cf').closest('section').querySelector('h2'),'Talk to Us','Have a question or a big idea? Going to miss a meeting? Write to us here and leadership will see it.'],
[()=>$('rb'),'Refer a Friend','Know someone who’d be great for SWEAR? We’ll email them an invitation from you.'],
[()=>$('kb'),'Get Your Club Keys','Do you run your school’s SWEAR Club? Ask for the keys and you get a club page you control. You can pick people from your school to lead it with you.'],
[tab('myclub'),'Your Club’s Page','News and slides from SWEAR, your club’s projects and the people in it. It’s all in here.'],
[tab('inbox'),'The SWEAR Inbox','Read and answer the SWEAR Gmail without leaving the portal.'],
[tab('update'),'Send an Update','Congratulate someone, say thank you or send a reminder. It lands as a big card at the top of their portal.'],
[tab('attendance'),'Attendance','Ask someone for a check-in and see who’s eligible for next semester.'],
[tab('applications'),'Applications','Read every application, set the deadline and copy the link to share with students.'],
[tab('alumni'),'Alumni','See where past members are now, and send them a thank-you.'],
[tab('views'),'Site Views','See how many people visit the website, and whether they came from Instagram.'],
[tab('clubs'),'Every SWEAR Club','Hand out club keys, send news to every club and answer what they send you.'],
[tab('manage'),'Manage the Portal','People, meeting dates, links and teams. If something needs changing, it’s probably in here.'],
[()=>$('ew'),'Edit the Website','Click on any words or photo on the website and change it. No code needed.']];
const sec=i=>()=>$(i).closest('section').querySelector('h2');
const CLUB=[[()=>$('cb-h').querySelector('.btn'),'Make It Yours','You have the keys. Say what your club is about, set your meeting time and pick a color.'],
[()=>$('cb-p').querySelector('form h3'),'Invite Your Club','Add people by email and we’ll send them an invitation. You can make someone a leader too.'],
[sec('cb-n'),'News from SWEAR','When we have something for your club, it shows up here.'],
[sec('cb-s'),'Send Us Something','Share photos, ask a question or pitch an idea. We’ll answer you right here.'],
[sec('cb-w'),'Plan Projects Together','Add an idea, then move it along until it’s done. Everyone in your club can help.'],
[sec('cb-m'),'Slides for Every Month','Open the newest slides here. Club leaders can add their own.']];
const SET={portal:[PORTAL,n=>'Welcome, '+n,'Want to see what you can do in here? It takes about a minute.'],club:[CLUB,()=>'Welcome to Your Club','Here’s a quick look at what you can do on your club’s page.']};
const COL=[['#f9b73a','#0b0b10'],['#b72b69','#fff'],['#b2b636','#0b0b10'],['#f7c5c4','#0b0b10'],['#014fa0','#fff']];
let T=null,wait=0,who='';
export const shutTour=()=>{clearTimeout(wait);if(T)T.end(true)};
const key=k=>'swearTour:'+k+':'+who,done=k=>{try{return localStorage.getItem(key(k))==='1'}catch(e){return true}},mark=k=>{try{localStorage.setItem(key(k),'1')}catch(e){}};
/* Waits for the page to fill in, and stays out of the way if something else is open */
export const firstTime=(k,name,root,id)=>{who=id||who;clearTimeout(wait);if(done(k))return;wait=setTimeout(()=>{if(!root.hidden&&!T&&!document.querySelector('dialog[open]')&&$('vw').hidden&&$('we').hidden&&(k==='portal'||root.id==='clp'||now()==='myclub'))tour(k,name,root)},1500)};
export function tour(k,name,root){if(T)return;const from=now();if(k==='portal')go('home');scrollTo(0,0);const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,[all,hi,sub]=SET[k],back=document.activeElement;
 const seen=e=>e&&e.getClientRects().length&&!e.disabled,L=all.filter(s=>{let e=null;try{e=s[0]()}catch(x){}return seen(e)});if(!L.length)return;mark(k);warmParty();
 const o=mk('div','tr'),spot=mk('div','tr-s'),card=mk('div','tr-c'),full=mk('div','tr-f');o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label','Tour');o.append(spot,full,card);document.body.append(o);root.inert=true;document.documentElement.classList.add('touring');root.style.transformOrigin='0 0';
 let i=-1,cam={x:0,y:0,s:1},move=null;const css=c=>`translate(${c.x}px,${c.y}px) scale(${c.s})`;
 /* Moves the camera. Between two far-apart spots it pulls back a little on the way, then zooms in again. */
 const shoot=(c,ms=950)=>{const a=cam;cam=c;if(move)move.cancel();root.style.transform=css(c);if(calm)return;const W=innerWidth/2,H=innerHeight*.34,at=(q,s)=>({x:W-(W-q.x)/q.s*s,y:H-(H-q.y)/q.s*s,s}),far=Math.hypot((W-a.x)/a.s-(W-c.x)/c.s,(H-a.y)/a.s-(H-c.y)/c.s)>260,m=Math.max(.7,Math.min(a.s,c.s)*.62),p=at(a,m),q=at(c,m);
  move=root.animate(far&&a.s>1.05?[{transform:css(a),easing:'cubic-bezier(.5,0,.6,1)'},{transform:css({x:(p.x+q.x)/2,y:(p.y+q.y)/2,s:m}),offset:.45,easing:'cubic-bezier(.2,.7,.2,1)'},{transform:css(c)}]:[{transform:css(a)},{transform:css(c)}],{duration:far?ms+250:ms,easing:'cubic-bezier(.3,.8,.2,1)'})};
 const aim=e=>{const nav=e.closest('.tabs');if(nav)nav.scrollLeft=e.offsetLeft-(nav.clientWidth-e.offsetWidth)/2;const was=root.style.transform;if(move)move.cancel();root.style.transform='none';const r=e.getBoundingClientRect(),b=root.getBoundingClientRect(),h2=/^H/.test(e.tagName);root.style.transform=was;let w=r.width;if(h2){const g=document.createRange();g.selectNodeContents(e);w=Math.min(w,g.getBoundingClientRect().width||w);root.style.transform='none';w=Math.min(r.width,g.getBoundingClientRect().width);root.style.transform=was}
  const s=Math.max(.8,Math.min(innerWidth<600?1.9:2.7,innerWidth*.8/w,innerHeight*.3/r.height)),X=r.left-b.left+w/2,Y=r.top-b.top+r.height/2;return{c:{x:innerWidth/2-b.left-X*s,y:innerHeight*.34-b.top-Y*s,s},w:w*s,h:r.height*s,round:!h2}};
 const bars=()=>{const d=mk('div','tr-b');d.setAttribute('aria-hidden','true');L.forEach((_,n)=>d.append(mk('i',n<=i?'on':'')));return d},btn=(t,f,c)=>{const b=mk('button',c,t);b.type='button';b.onclick=f;return b};
 const cover=(h,p,row,end)=>{spot.hidden=true;card.hidden=true;full.hidden=false;const im=mk('img');im.src='../img/sticker.png';im.alt='';const r=mk('div','rw');r.append(...row);const t=mk('h2','',h);t.tabIndex=-1;full.replaceChildren(im,t,mk('p','',p),r);full.className='tr-f'+(end?' end':'');void full.offsetWidth;full.classList.add('in');t.focus({preventScroll:true})};
 const step=n=>{i=n;if(n<0)return cover(hi(name),sub,[btn('Show Me Around',()=>step(0),'btn w'),btn('Skip',()=>T.end(),'ln')]);
  if(n>=L.length){shoot({x:0,y:0,s:1},700);cover('You’re All Set','That’s everything. You can take this tour again from the bottom of the page.',[btn('Let’s Go',()=>T.end(),'btn w')],true);if(!calm)party();return}
  const[f,h,p]=L[n],e=f();if(!seen(e))return step(n+1);const a=aim(e),[bg,fg]=COL[n%COL.length],first=spot.hidden;full.hidden=true;spot.hidden=false;card.hidden=false;shoot(a.c,first?1150:950);
  const pad=innerWidth<600?10:18;spot.style.width=a.w+pad*2+'px';spot.style.height=a.h+pad*2+'px';spot.style.borderRadius=a.round?'999px':'30px';spot.classList.remove('hit');void spot.offsetWidth;spot.classList.add('hit');
  const t=mk('h2','',h);t.tabIndex=-1;const r=mk('div','rw');r.append(btn(n===L.length-1?'Finish':'Next',()=>step(n+1),'btn'),n?btn('Back',()=>step(n-1),'ln'):'',btn('Skip the Tour',()=>T.end(),'ln sk'));card.replaceChildren(bars(),t,mk('p','',p),r);card.style.background=bg;card.style.color=fg;if(!calm)card.animate([{transform:'translate(-50%,60px) rotate(-2.5deg) scale(.94)',opacity:0},{transform:'translate(-50%,-8px) rotate(.6deg) scale(1.01)',opacity:1,offset:.65},{transform:'translate(-50%,0)',opacity:1}],{duration:560,delay:first?420:260,fill:'backwards',easing:'cubic-bezier(.2,.8,.3,1)'});t.focus({preventScroll:true})};
 const keys=e=>{if(e.key==='Escape'){e.preventDefault();T.end()}else if(e.key==='ArrowRight'&&i<L.length)step(i+1);else if(e.key==='ArrowLeft'&&i>0)step(i-1);else if(e.key==='Tab'){const B=[...o.querySelectorAll('button')].filter(b=>b.getClientRects().length),a=B.indexOf(document.activeElement);e.preventDefault();B[(a+(e.shiftKey?-1:1)+B.length)%B.length].focus()}};
 let rz=0;const size=()=>{clearTimeout(rz);rz=setTimeout(()=>{if(i>=0&&i<L.length)step(i)},200)};addEventListener('keydown',keys);addEventListener('resize',size);
 T={end:fast=>{const x=T;if(!x)return;T=null;removeEventListener('keydown',keys);removeEventListener('resize',size);clearTimeout(rz);const clean=()=>{if(move)move.cancel();root.style.transform=root.style.transformOrigin='';document.documentElement.classList.remove('touring');o.remove()};root.inert=false;if(fast||calm)clean();else{shoot({x:0,y:0,s:1},600);o.classList.add('out');setTimeout(clean,620)}if(!fast&&k==='portal'&&from!=='home')go(from);else if(!fast&&back&&back.focus)back.focus({preventScroll:true})}};step(-1)}
/* The first time someone opens My Club inside the portal, they get the club tour */
export const clubTour=(name,root)=>{hooks.myclub=()=>firstTime('club',name,root)};
