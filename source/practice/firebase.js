/* An in-memory stand-in for Firebase that enforces our real firestore.rules */
import {load} from './rules.js';import RULES from '../firestore.rules';
const W=window,allow=load(RULES);const TS=d=>({toDate:()=>new Date(d),toMillis:()=>+new Date(d),ts:+new Date(d)});
const rev=(k,v)=>v&&v.ts!=null?TS(v.ts):v;const S=W.S=JSON.parse(sessionStorage.getItem('S')||JSON.stringify(W.SEED||{}),rev);W.DENY=[];const L=[];
const keep=()=>sessionStorage.setItem('S',JSON.stringify(S));const cp=x=>x===undefined?x:JSON.parse(JSON.stringify(x),rev);
const auth=W.A={currentUser:null};const me=()=>auth.currentUser?{uid:'u-'+auth.currentUser.email,token:{email:auth.currentUser.email,email_verified:auth.currentUser.emailVerified,firebase:{sign_in_provider:auth.how||'google.com'}}}:null;
const chk=(op,p,data)=>{const y=allow(op,p,{auth:me(),db:x=>S[x],now:NOWT,data,old:S[p]});if(!y){W.DENY.push(op+' '+p);const e=Error('denied '+op+' '+p);e.code='permission-denied';throw e}};
const NOWT=TS(Date.now());const real=d=>Object.fromEntries(Object.entries(d).map(([k,v])=>[k,v===ST?NOWT:v]));const ST={st:1};
const mkU=e=>({email:e,emailVerified:auth.how!=='password'||/^verified|example\.com$/.test(e),getIdTokenResult:async()=>({signInProvider:auth.how||'google.com'}),uid:'u-'+e,displayName:W.DN||e.split('@')[0].replace(/^./,c=>c.toUpperCase())+' Lee',getIdToken:async()=>((S['members/'+e]||{}).can||{}).mail===1?'lead':'t'});
export const initializeApp=()=>({}),getAuth=()=>auth,getFirestore=()=>({});
const set=(e,how)=>{auth.how=how||'google.com';sessionStorage.setItem('how',auth.how);auth.currentUser=e?mkU(e):null;e?sessionStorage.setItem('me',e):sessionStorage.removeItem('me');auth.cb&&auth.cb(auth.currentUser)};W.SI=set;
/* Any email signs in with the password "practice". Links that would be emailed are listed in MAILED. */
W.MAILED=[];const no=c=>{const e=Error(c);e.code='auth/'+c;throw e};
export const signInWithEmailAndPassword=async(a,e,p)=>p==='practice'?set(e,'password'):no('invalid-credential'),createUserWithEmailAndPassword=async(a,e)=>/example\.com$/.test(e)?no('email-already-in-use'):{},sendPasswordResetEmail=async(a,e,o)=>{W.MAILED.push('password '+e+' '+o.url)},sendEmailVerification=async u=>{W.MAILED.push('confirm '+u.email)},deleteApp=async()=>{};
export const signInWithPopup=async()=>set(W.WHO||'new@x.com'),signOut=async()=>set(null);export class GoogleAuthProvider{setCustomParameters(){}}
export const onAuthStateChanged=(a,f)=>{a.cb=f;const e=sessionStorage.getItem('me');auth.how=sessionStorage.getItem('how')||'google.com';setTimeout(()=>{auth.currentUser=e?mkU(e):null;f(auth.currentUser)})};
export const doc=(d,...p)=>{if(d&&d.c){const id=p[0]||'n'+Math.random().toString(36).slice(2,14).padEnd(12,'x');return{path:d.c+'/'+id,id}}return{path:p.join('/'),id:p[p.length-1]}},collection=(d,p)=>({c:p,w:[]}),query=(c,...q)=>({...c,w:[...c.w,...q.filter(Boolean)]}),orderBy=(k,d)=>({o:k,d}),limit=n=>({n}),documentId=()=>'__id',where=(k,op,v)=>({k,op,v}),serverTimestamp=()=>ST,Timestamp={fromDate:d=>TS(d)};
const snap=p=>({id:p.split('/').pop(),exists:()=>p in S,data:()=>cp(S[p])});
const run=q=>{let a=Object.keys(S).filter(p=>p.split('/')[0]===q.c);q.w.forEach(w=>{if(w.k==='__id')a=a.filter(p=>p.split('/')[1]>=w.v);else if(w.k)a=a.filter(p=>w.op==='=='?S[p][w.k]===w.v:(S[p][w.k]||[]).includes(w.v))});if(!a.length)try{const f={};q.w.forEach(w=>{if(w.k&&w.k!=='__id')f[w.k]=w.op==='=='?w.v:[w.v]});const y=allow('list',q.c+'/x',{auth:me(),db:x=>S[x],now:NOWT,old:f});if(!y)throw 0}catch(e){W.DENY.push('list '+q.c);const x=Error('denied');x.code='permission-denied';throw x}a.forEach(p=>chk('list',p));q.w.forEach(w=>{if(w.o)a.sort((x,y)=>(w.d==='desc'?-1:1)*((S[x][w.o]?.ts||0)-(S[y][w.o]?.ts||0)))});return{docs:a.map(snap)}};
const read=r=>{if(r.path){chk('get',r.path);return snap(r.path)}return run(r)};
export const getDoc=async r=>read(r),getDocs=async r=>read(r);
const fire=()=>{keep();setTimeout(()=>L.forEach(l=>{if(l.dead)return;try{l.f(read(l.r))}catch(e){if(e.code){l.dead=true;l.x&&l.x(e)}else throw e}}))};
const wr=(p,d,m)=>{const n=m?{...cp(S[p]||{}),...real(d)}:real(d);chk(p in S?'update':'create',p,n);S[p]=n},rm=p=>{chk('delete',p);delete S[p]};
export const updateDoc=async(r,d)=>{if(!(r.path in S)){const e=Error('none');e.code='not-found';throw e}wr(r.path,d,true);fire()};
export const setDoc=async(r,d,o)=>{wr(r.path,d,o&&o.merge);fire()},deleteDoc=async r=>{rm(r.path);fire()},addDoc=async(c,d)=>{const i='id'+Math.random().toString(36).slice(2,14);wr(c.c+'/'+i,d);fire();return{id:i}};
export const writeBatch=()=>{const a=[];return{update:(r,d)=>a.push(()=>wr(r.path,d,true)),set:(r,d,o)=>a.push(()=>wr(r.path,d,o&&o.merge)),delete:r=>a.push(()=>rm(r.path)),commit:async()=>{const b={...S};try{a.forEach(f=>f())}catch(e){Object.keys(S).forEach(k=>delete S[k]);Object.assign(S,b);throw e}fire()}}};
export const runTransaction=async(d,f)=>{const r=await f({get:async x=>read(x),set:(x,v)=>wr(x.path,v)});fire();return r};
export const onSnapshot=(r,f,x)=>{const l={r,f,x};L.push(l);setTimeout(()=>{if(l.dead)return;try{f(read(r))}catch(e){if(e.code){l.dead=true;x&&x(e)}else throw e}});return()=>{l.dead=true}};
