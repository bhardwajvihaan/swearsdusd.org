/* npm run practice: opens a pretend copy of the whole site on your computer, with made-up people. Nothing in it reaches the real portal, and no emails are sent. */
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {readFileSync, existsSync, statSync} from 'node:fs';
import {join, extname, normalize} from 'node:path';
import {pages} from './pages.mjs';
import {people, seed} from './practice/people.mjs';
process.chdir(new URL('.', import.meta.url).pathname);
const PORT = +process.env.PORT || 4321, fb = join(process.cwd(), 'practice/firebase.js');
const make = async from => (await build({entryPoints: [from], bundle: true, format: 'iife', write: false, logLevel: 'error', loader: {'.rules': 'text'}, alias: {'firebase/app': fb, 'firebase/auth': fb, 'firebase/firestore': fb},
  plugins: [{name: 'mail', setup(b) { b.onLoad({filter: /portal\/live\.js$/}, a => ({contents: readFileSync(a.path, 'utf8').replace('@MAIL', '/pretend-email'), loader: 'js'})) }}]})).outputFiles[0].text;
const bar = `<style>body{padding-bottom:90px}</style><div style="position:fixed;left:12px;bottom:12px;z-index:999;background:#0b0b10;color:#fff;border-radius:18px;padding:10px 14px;font:500 15px/1.3 system-ui">Practice copy. Sign in as <select id="who" style="font:inherit;color:#000;border-radius:8px;padding:4px"><option value="">Signed out</option>${people.map(([e, n]) => `<option value="${e}">${n}</option>`).join('')}</select> <button id="fresh" style="font:inherit;background:none;border:0;color:#f9b73a;text-decoration:underline;cursor:pointer">Start over</button></div>
<script>window.SEED=${JSON.stringify(seed()).replace(/</g, '\\u003c')};(()=>{const w=document.getElementById('who');w.value=sessionStorage.getItem('me')||'';w.onchange=()=>SI(w.value||null);document.getElementById('fresh').onclick=()=>{sessionStorage.clear();location.reload()}})()</script>`;
/* Pretend conversations for the Partner Inbox */
let replied = 0; const chats = n => { const h = 36e5, t = Date.now(); return [
  {id: '19aa00bb11cc', to: 'maria@example.org', subject: 'Snacks for Our Wellness Fair', messages: [{us: true, from: 'SWEAR Committee', at: t - 30 * h, text: 'Dear Ms. Lopez,\n\nWould you be open to donating snacks for our wellness fair?', files: []}, {us: false, from: 'Maria Lopez', at: t - 3 * h, text: 'We would love to! A few questions first:\n\n- How many students are you expecting?\n- Is there a fridge?\n- What time should we drop off?\n\nHere’s our order form: https://example.org/form?utm_source=email&utm_campaign=a-really-long-tracking-link-that-no-one-wants-to-read\n\nThanks,\nMaria', files: ['Order Form.pdf']}, ...Array(n).fill({us: true, from: 'SWEAR Committee', at: t, text: 'A practice reply.', files: []})]},
  {id: '19aa00bb22dd', to: 'info@example.com', subject: 'Thank You from SWEAR', messages: [{us: true, from: 'SWEAR Committee', at: t - 50 * h, text: 'Thank you for speaking at our summit.', files: []}]}] };
const gmail = q => { const all = true, C = [...chats(replied), {id: '19aa00bb33ee', subject: 'Question about Tuesday', messages: [{us: false, from: 'Rep Six', email: 'rep6@example.com', at: Date.now() - 2e6, text: 'Is the meeting still at 6? I might be ten minutes late.', files: []}]}, ...Array.from({length: 12}, (_, i) => ({id: '19aa00cc' + (1000 + i), subject: 'District Newsletter, Week ' + (12 - i), messages: [{us: false, from: 'District News', email: 'news@example.org', at: Date.now() - (i + 2) * 6e8, text: 'Here’s what’s happening this week.', files: []}]}))], P = ['19aa00bb11cc', '19aa00bb22dd'];
  if (q.open) { const t = C.find(x => x.id === q.open); return {ok: true, to: t.to || t.messages[0].email, others: t.id === '19aa00bb11cc' ? ['sam@example.org', 'orders@example.org'] : [], messages: t.messages.map(m => ({email: t.to, ...m}))} }
  const lead = q.token === 'lead', view = lead ? 'partners' : q.view, L = C.filter(t => view === 'partners' ? P.includes(t.id) : view === 'sent' ? t.messages.some(m => m.us) : t.messages.some(m => !m.us) && (q.find || (t.id > '19aa00cc') === (view === 'other'))).map(t => { const m = t.messages, l = m[m.length - 1], h = [...m].reverse().find(x => !x.us); return {id: t.id, subject: t.subject, who: h ? h.from : 'To ' + t.to, at: l.at, n: m.length, us: l.us, unread: !l.us && t.id < '19aa00cc', partner: P.includes(t.id), bit: l.text.slice(0, 140)} }).filter(t => !q.find || JSON.stringify(t).toLowerCase().includes(q.find.toLowerCase())).sort((a, b) => b.at - a.at), s = q.page ? 10 : 0;
  return {ok: true, all: !lead, view, next: L.length > s + 10 ? 'more' : '', threads: L.slice(s, s + 10)} };
const TYPE = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ics': 'text/calendar'};
createServer(async (q, r) => {
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname), page = path.match(/^\/(portal|apply|alumni)\/?$/);
  try {
    if (path === '/pretend-email') { let s = ''; for await (const c of q) s += c; const B = JSON.parse(s), n = B.kind === 'outside' ? 2 : (B.ids || [1]).length; if (B.kind === 'inbox') { r.setHeader('Content-Type', 'application/json'); return r.end(JSON.stringify(gmail(B))) } if (B.kind === 'replies') replied++; r.setHeader('Content-Type', 'application/json'); return r.end(JSON.stringify({ok: true, count: n})) }
    if (path === '/practice.js') { r.setHeader('Content-Type', TYPE['.js']); return r.end(await make('portal/live.js')) }
    if (path === '/practice-globe.js') { r.setHeader('Content-Type', TYPE['.js']); return r.end(await make('globe/globe.js')) }
    if (path === '/globe/') { r.setHeader('Content-Type', TYPE['.html']); return r.end(readFileSync('globe/page.html', 'utf8').replace('@ENGINE', () => bar + '<script src="/practice-globe.js"></script>')) }
    if (page) { if (!path.endsWith('/')) { r.writeHead(302, {Location: path + '/'}); return r.end() } r.setHeader('Content-Type', TYPE['.html']); return r.end(pages(() => bar + '<script src="/practice.js"></script>')[page[1]]) }
    let f = join('..', normalize(path)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!f.startsWith('..') || !existsSync(f)) { r.writeHead(404); return r.end('Not found') }
    r.setHeader('Content-Type', TYPE[extname(f)] || 'application/octet-stream'); r.end(readFileSync(f));
  } catch (e) { console.error(e.message); r.writeHead(500); r.end('Something in the code broke. Check the terminal.') }
}).listen(PORT, '127.0.0.1', () => console.log(`Practice copy: http://localhost:${PORT}/portal/`));
