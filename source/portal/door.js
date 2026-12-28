import {initializeApp,deleteApp} from 'firebase/app';
import {getAuth,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,sendEmailVerification} from 'firebase/auth';
import {FB} from './setup.js';
import {$} from './ui.js';
/* Signing in with an email and password, for people without a Google account.
   Nobody picks a password on our page. We email a link, and the password gets set from there, so only the person who can open that inbox can ever set it. */
const say=t=>{$('err').textContent=t},mail=()=>$('ge-e').value.trim().toLowerCase(),good=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const BUSY='Too many tries for now. Wait a few minutes and try again.',NET='We couldn’t connect. Check your internet and try again.';
const oops=c=>/too-many|quota/.test(c)?BUSY:/network/.test(c)?NET:/not-allowed/.test(c)?'Signing in with a password isn’t turned on yet. Please use Google for now.':'';
export const closeDoor=()=>{$('ge-f').reset();$('ge-f').hidden=true;delete $('in').dataset.pw;$('ge').setAttribute('aria-expanded','false')};
export function openDoor(auth,own){
 $('ge').onclick=()=>{$('ge-f').hidden=false;$('in').dataset.pw='';$('ge').setAttribute('aria-expanded','true');say('');$('ge-e').focus()};
 $('ge-b').onclick=()=>{closeDoor();say('');$('ge').focus()};
 const all=on=>$('ge-f').querySelectorAll('button').forEach(b=>{b.disabled=on});
 $('ge-f').onsubmit=async e=>{e.preventDefault();const id=mail(),p=$('ge-p').value;if(!good(id)){say('Enter your email address.');$('ge-e').focus();return}if(id===own){say('The SWEAR account signs in with Google.');return}if(!p){say('Enter your password. If you don’t have one yet, press First Time Here.');$('ge-p').focus();return}
  all(true);say('Signing in…');try{await signInWithEmailAndPassword(auth,id,p);$('ge-p').value=''}catch(x){say(oops(x.code||'')||'That email and password don’t match. If this is your first time, press First Time Here.')}all(false)};
 $('ge-n').onclick=async()=>{const id=mail();if(!good(id)){say('Enter your email address first, then press First Time Here.');$('ge-e').focus();return}if(id===own){say('The SWEAR account signs in with Google.');return}
  all(true);say('Sending…');let app=null;try{
   /* The account is made off to the side with a throwaway password no one sees. The emailed link replaces it. */
   app=initializeApp(FB,'door'+Date.now());const side=getAuth(app),junk='Aa1!'+[...crypto.getRandomValues(new Uint8Array(24))].map(n=>n.toString(16).padStart(2,'0')).join('');
   try{await createUserWithEmailAndPassword(side,id,junk)}catch(x){if(x.code!=='auth/email-already-in-use')throw x}
   await sendPasswordResetEmail(side,id,{url:location.origin+location.pathname});
   say('Check your email. We sent a link to '+id+' to choose your password. If you don’t see it, look in spam. Then come back here and sign in.')}
  catch(x){say(oops(x.code||'')||(/invalid-email/.test(x.code)?'Check that email address.':'That didn’t send. Please try again.'))}
  if(app)deleteApp(app).catch(()=>{});all(false)}}
/* Someone who got in with a password but never opened an email from us. Returns what to tell them, or nothing if they're fine. */
export const unproven=async(u,own)=>{let how='';try{how=(await u.getIdTokenResult()).signInProvider}catch(e){}if(how!=='password')return'';if((u.email||'').toLowerCase()===own)return'The SWEAR account signs in with Google.';if(u.emailVerified)return'';try{await sendEmailVerification(u,{url:location.origin+location.pathname})}catch(e){if(/too-many/.test(e.code))return'Check your email for the link we already sent, then sign in again.'}return'One more step. We sent a link to '+u.email+' to make sure it’s yours. Open it, then sign in again.'};
