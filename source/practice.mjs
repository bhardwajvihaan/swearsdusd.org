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
const TYPE = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ics': 'text/calendar'};
createServer(async (q, r) => {
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname), page = path.match(/^\/(portal|apply|alumni)\/?$/);
  try {
    if (path === '/pretend-email') { let s = ''; for await (const c of q) s += c; const n = (JSON.parse(s).ids || [1]).length; r.setHeader('Content-Type', 'application/json'); return r.end(JSON.stringify({ok: true, count: n})) }
    if (path === '/practice.js') { r.setHeader('Content-Type', TYPE['.js']); return r.end(await make('portal/live.js')) }
    if (path === '/practice-globe.js') { r.setHeader('Content-Type', TYPE['.js']); return r.end(await make('globe/globe.js')) }
    if (path === '/globe/') { r.setHeader('Content-Type', TYPE['.html']); return r.end(readFileSync('globe/page.html', 'utf8').replace('@ENGINE', () => bar + '<script src="/practice-globe.js"></script>')) }
    if (page) { if (!path.endsWith('/')) { r.writeHead(302, {Location: path + '/'}); return r.end() } r.setHeader('Content-Type', TYPE['.html']); return r.end(pages(() => bar + '<script src="/practice.js"></script>')[page[1]]) }
    let f = join('..', normalize(path)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!f.startsWith('..') || !existsSync(f)) { r.writeHead(404); return r.end('Not found') }
    r.setHeader('Content-Type', TYPE[extname(f)] || 'application/octet-stream'); r.end(readFileSync(f));
  } catch (e) { console.error(e.message); r.writeHead(500); r.end('Something in the code broke. Check the terminal.') }
}).listen(PORT, '127.0.0.1', () => console.log(`Practice copy: http://localhost:${PORT}/portal/`));
