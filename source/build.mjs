/* npm run build: makes the live /portal/, /apply/ and /alumni/ pages from the files in this folder. */
import {build} from 'esbuild';
import {readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync} from 'node:fs';
import {pages} from './pages.mjs';
process.chdir(new URL('.', import.meta.url).pathname);
/* The address of the email script. It only changes if someone makes a brand new deployment. */
const MAIL = 'https://script.google.com/macros/s/AKfycbxUDpEe691ztXvKdDf0CZT25L3vPmY1Frgrx3RdGWlcvfpaI8G7JGMyYpBQYLXPcns7vA/exec';
const swapMail = url => ({name: 'mail', setup(b) { b.onLoad({filter: /portal\/live\.js$/}, a => ({contents: readFileSync(a.path, 'utf8').replace('@MAIL', url), loader: 'js'})) }});
await build({entryPoints: ['portal/live.js'], bundle: true, minify: true, format: 'iife', target: ['safari15', 'chrome100'], outfile: '.practice/portal.js', logLevel: 'error', plugins: [swapMail(MAIL)]});
/* A new number each time makes browsers pick up the new version */
const js = readFileSync('.practice/portal.js', 'utf8'), old = (() => { try { return readFileSync('../portal/portal.js', 'utf8') } catch { return '' } })();
let v = +readFileSync('VERSION', 'utf8'); if (js !== old) { v++; writeFileSync('VERSION', v + '\n') }
const out = pages(d => `<script type="module" src="${d}portal.js?v=${v}"></script>`);
/* Everything here is public, so stop if someone's details got in */
const files = [js, ...Object.values(out), ...readdirSync('portal').map(f => readFileSync('portal/' + f, 'utf8'))].join('\n');
const leaks = [...new Set([...(files.match(/[\w.+-]+@(?:gmail|icloud|yahoo|outlook|hotmail|me|sandi|stu\.sandi)\.(?:com|net)/gi) || []).filter(e => !['swear.sdusd@gmail.com', 'jordan@gmail.com'].includes(e.toLowerCase())), ...(files.match(/https:\/\/[\w.-]*zoom\.us\/\S{0,20}/g) || [])])];
if (leaks.length) { console.error('Stopped. These look private and shouldn’t be in the code:\n' + leaks.join('\n')); process.exit(1) }
for (const k in out) { mkdirSync('../' + k, {recursive: true}); writeFileSync(`../${k}/index.html`, out[k]) }
writeFileSync('../portal/portal.js', js); rmSync('.practice/portal.js');
console.log('Built version ' + v + '. Nothing is live until you commit and push.');
