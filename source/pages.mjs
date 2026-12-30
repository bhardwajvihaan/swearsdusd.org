/* Turns portal/page.html into the four pages: /portal/, /apply/, /alumni/ and /clubs/ */
import {readFileSync} from 'node:fs';
const here = f => new URL(f, import.meta.url);
const swap = (t, pairs) => pairs.reduce((s, [a, b]) => { if (s.split(a).length !== 2) throw new Error('build.mjs expected to find this once in page.html, so update pages.mjs too: ' + a.slice(0, 90)); return s.replace(a, () => b) }, t);
const head = (title, extra) => `<title>${title}</title>${extra}<meta property="og:image" content="https://swearsdusd.org/img/swear-logo.png">`;
export const pages = script => {
  const fill = {'@ICON': '../img/icon.png', '@FONT': '../fonts/funnel.woff2', '@HAND': '../img/sticker.png', '@LOGO': '../img/logo-nav.png', '@SITE': '../', '@BANNER': ''};
  let t = readFileSync(here('portal/page.html'), 'utf8');
  for (const k in fill) t = t.split(k).join(fill[k]);
  const portal = t.split('@ENGINE').join(script('')), other = t.split('@ENGINE').join(script('../portal/'));
  const H1 = '<h1 id="gh">Member Portal</h1>', INTRO = 'For SWEAR representatives. Meeting links, dates, and everything you need for the year are in here.', LINK = '<a class="tg" id="tg" href="../apply/">Want to Join SWEAR? Apply Here</a>', NOTE = 'Use the email you gave SWEAR. Can’t get in? Write to swear.sdusd@gmail.com.', T = t.match(/<title>.*?<\/title>/)[0];
  const apply = swap(other, [[H1, '<h1 id="gh">Apply to SWEAR</h1>'], ['<main id="in">', '<main id="in" data-m="apply">'], ['<meta name="robots" content="noindex">', ''],
    [T, head('Apply | SWEAR', '<meta name="description" content="Apply to represent your high school on SWEAR, San Diego Unified\'s student-led mental health committee."><meta property="og:title" content="Apply to SWEAR"><meta property="og:description" content="Represent your high school on San Diego Unified\'s student-led mental health committee.">')],
    [INTRO, 'Represent your high school on San Diego Unified’s student-led mental health committee.'], [LINK, '<a class="tg" id="tg" href="../portal/">Already a Member? Go to the Member Portal</a>'], [NOTE, 'Use a personal email, not your stu.sandi.net one. It’s how we’ll reach you.']]);
  const alumni = swap(other, [[H1, '<h1 id="gh">SWEAR Alumni</h1>'],
    [T, head('Alumni | SWEAR', '<meta property="og:title" content="SWEAR Alumni"><meta property="og:description" content="Tell us where you are now and what you’ve been up to since SWEAR.">')],
    [INTRO, 'Once you’ve been part of SWEAR, you always are. Tell us where you are now and what you’ve been up to.'], [LINK, '<a class="tg" id="tg" href="../">See the New Website</a>'], [NOTE, 'Any personal email works. Can’t get in? Write to swear.sdusd@gmail.com and we’ll add your answers for you.']]);
  const clubs = swap(other, [[H1, '<h1 id="gh">SWEAR Clubs</h1>'],
    [T, head('Clubs | SWEAR', '<meta property="og:title" content="SWEAR Clubs"><meta property="og:description" content="For wellness clubs at San Diego Unified high schools.">')],
    [INTRO, 'For wellness club leaders and members. Get news and slides from SWEAR, plan projects and tell us what your club is doing.'], [LINK, '<a class="tg" id="tg" href="../portal/">On the SWEAR Committee? Go to the Member Portal</a>'], [NOTE, 'Use the email your club leader or SWEAR added. Can’t get in? Write to swear.sdusd@gmail.com.']]);
  return {portal, apply, alumni, clubs};
};
