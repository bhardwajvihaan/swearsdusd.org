// Every email the portal sends: announcements, private messages, updates, birthdays, alumni thank-yous, and invitations to apply.
// The function called birthdays runs by itself every morning. It's set up under Triggers, the clock icon on the left.
// It holds no secrets: the sender's own sign-in is what lets it read the list.
const DB = 'https://firestore.googleapis.com/v1/projects/swear-portal/databases/(default)/documents/';
const SITE = 'https://swearsdusd.org/portal/';
const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const q = JSON.parse(e.postData.contents);
    if (typeof q.token !== 'string' || !/^[A-Za-z0-9]{10,40}$/.test(q.post || '') || !['posts', 'notes', 'asks', 'refs', 'notices', 'bday', 'thanks', 'outside', 'inbox', 'contacts', 'replies', 'clubsends', 'clubkeys', 'clubhi', 'clubnews'].includes(q.kind)) return out({ why: 'bad' });
    if (q.kind === 'inbox') return inbox(q, PropertiesService.getScriptProperties());
    if (q.kind === 'contacts') return contacts(q);
    lock.waitLock(150000);
    const sent = PropertiesService.getScriptProperties();
    if (sent.getProperty(q.post)) return out({ why: 'already' });
    if (q.kind === 'clubkeys') return knock(q);
    if (q.kind === 'clubhi') return greet(q, sent);
    if (q.kind === 'clubnews') return clubnews(q, sent);
    if (q.kind === 'asks' || q.kind === 'clubsends') return ask(q, sent);
    if (q.kind === 'refs') return refer(q, sent);
    if (q.kind === 'notices') return update(q, sent);
    if (q.kind === 'bday') return remember(q, sent);
    if (q.kind === 'thanks') return thanks(q, sent);
    if (q.kind === 'outside') return outside(q, sent);
    if (q.kind === 'replies') return respond(q, sent);
    // Only editors can read the full list, so this fails for anyone else.
    const list = read('members?pageSize=300', q.token);
    const post = read(q.kind + '/' + q.post, q.token);
    if (!list || !post) return out({ why: 'denied' });
    const only = q.kind === 'notes' ? (post.fields.to.arrayValue.values || []).map(v => v.stringValue) : null;
    const people = (list.documents || []).map(d => ({ to: decodeURIComponent(d.name.split('/').pop()), name: d.fields && d.fields.name ? d.fields.name.stringValue : '' }))
      .filter(p => EMAIL.test(p.to) && (!only || only.includes(p.to)));
    if (!people.length) return out({ why: 'empty' });
    if (MailApp.getRemainingDailyQuota() < people.length) return out({ why: 'limit' });
    const f = post.fields, title = f.title.stringValue.replace(/\s+/g, ' ').trim();
    const by = f.by ? f.by.stringValue : 'SWEAR', all = f.body.stringValue.trim();
    const text = all.length > 400 ? all.slice(0, 400).replace(/\s+\S*$/, '') + '…' : all;
    sent.setProperty(q.post, new Date().toISOString());
    const count = each(people, {
      subject: 'SWEAR: ' + title, art: topOf(f, only ? 'message' : 'announcement'), title: title, text: text, by: by,
      button: 'Open the Portal', link: SITE, foot: ''
    });
    return count ? out({ ok: true, count: count }) : out({ why: 'error' });
  } catch (err) {
    console.error(err);
    return out({ why: 'error' });
  } finally {
    lock.releaseLock();
  }
}

// A rep's message to leadership. It only ever goes to the SWEAR inbox.
function ask(q, sent) {
  const club = q.kind === 'clubsends', m = read(q.kind + '/' + q.post, q.token);
  if (!m || (club && m.fields.from.stringValue !== whose(q.token))) return out({ why: 'denied' });
  const f = m.fields, from = f.from.stringValue, name = (club ? f.by : f.name).stringValue.replace(/\s+/g, ' ').trim();
  const cache = CacheService.getScriptCache(), key = 'n' + from, n = Number(cache.get(key) || 0);
  if (n >= 5 || MailApp.getRemainingDailyQuota() < 1) return out({ why: 'limit' });
  cache.put(key, String(n + 1), 21600);
  sent.setProperty(q.post, new Date().toISOString());
  MailApp.sendEmail({
    to: 'swear.sdusd@gmail.com', replyTo: from, name: 'SWEAR Member Portal',
    subject: (club ? 'Clubs: ' + f.kind.stringValue : 'Portal: ' + f.topic.stringValue) + ', from ' + name,
    body: f.body.stringValue + (club && f.link.stringValue ? '\n\n' + f.link.stringValue : '') + '\n\n' + name + '\n' + from + '\n\nReply to this email to answer, or open the portal: ' + SITE
  });
  return out({ ok: true, count: 1 });
}

// A rep asked for the keys to their club. This only goes to the SWEAR inbox.
const CLUBS = 'https://swearsdusd.org/clubs/', people2 = l => (l.documents || []).map(d => ({ to: decodeURIComponent(d.name.split('/').pop()), name: d.fields.name.stringValue, club: d.fields.club.stringValue }));
function knock(q) {
  const me = whose(q.token), m = read('clubasks/' + encodeURIComponent(me), q.token), cache = CacheService.getScriptCache();
  if (!m) return out({ why: 'denied' });
  if (cache.get('ck' + me) || MailApp.getRemainingDailyQuota() < 1) return out({ why: 'limit' });
  cache.put('ck' + me, '1', 21600);
  const f = m.fields, name = f.name.stringValue.replace(/\s+/g, ' ');
  MailApp.sendEmail({ to: 'swear.sdusd@gmail.com', replyTo: me, name: 'SWEAR Member Portal', subject: 'Clubs: ' + name + ' is asking for club keys',
    body: name + ' would like to run ' + f.club.stringValue + ' at ' + f.school.stringValue + '.' + (f.note.stringValue ? '\n\n' + f.note.stringValue : '') + '\n\nSay yes or no under Clubs in the portal: ' + SITE + '#clubs' });
  return out({ ok: true, count: 1 });
}

// Welcomes someone to their club's page. The words are fixed, and each person gets it once per club.
function greet(q, sent) {
  const L = Array.isArray(q.to) ? q.to.slice(0, 20).map(x => String(x).toLowerCase()).filter(x => EMAIL.test(x) && x.length <= 120) : [], me = whose(q.token);
  const mine = read('clubpeople/' + encodeURIComponent(me), q.token), runs = mine && mine.fields.lead.booleanValue === true ? mine.fields.club.stringValue : '';
  // Only someone who runs clubs, or the leader of this one, can do this.
  const all = !!read('clubpeople?pageSize=1', q.token);
  let count = 0, had = 0, no = 0;
  L.forEach(e => {
    const p = read('clubpeople/' + encodeURIComponent(e), q.token);
    if (!p || (!all && p.fields.club.stringValue !== runs)) { no++; return; }
    const id = p.fields.club.stringValue, key = 'ch:' + e + ':' + id, c = read('clubs/' + encodeURIComponent(id), q.token), lead = p.fields.lead.booleanValue === true;
    if (!c || sent.getProperty(key)) { had++; return; }
    if (MailApp.getRemainingDailyQuota() < 1) return;
    sent.setProperty(key, '1');
    const name = c.fields.name.stringValue.replace(/\s+/g, ' ');
    count += each([{ to: e, name: p.fields.name.stringValue }], { subject: 'Your Club Has a Page on SWEAR', art: 'welcome', title: lead ? 'You Have the Keys to Your Club' : 'You’re In',
      text: (lead ? 'You’re a leader of ' + name + ', ' + c.fields.school.stringValue + '. On your club page you can invite people, set your meeting time, plan projects, add slides and send things to SWEAR.' : 'You’ve been added to ' + name + ', ' + c.fields.school.stringValue + '. On your club page you’ll find news and slides from SWEAR, and you can plan projects with your club.') + '\n\nSign in with Google, or press Sign in with Email to make a password.',
      by: 'SWEAR', button: 'Open My Club Page', link: CLUBS, foot: 'Sign in with this email address. If this isn’t for you, reply and we’ll take you off.' });
  });
  return out(count ? { ok: true, count: count } : { why: had ? 'already' : no ? 'denied' : 'limit' });
}

// News from SWEAR leadership to one club, or all of them.
function clubnews(q, sent) {
  const n = read('clubnews/' + q.post, q.token), list = read('clubpeople?pageSize=300', q.token), cl = read('clubs?pageSize=300', q.token);
  if (!n || !list || !cl || n.fields.from.stringValue !== whose(q.token)) return out({ why: 'denied' });
  const f = n.fields, to = f.to.stringValue, on = (cl.documents || []).filter(d => d.fields.on.booleanValue === true).map(d => decodeURIComponent(d.name.split('/').pop()));
  const L = people2(list).filter(p => EMAIL.test(p.to) && on.includes(p.club) && (to === 'all' || p.club === to));
  if (!L.length) return out({ why: 'empty' });
  if (MailApp.getRemainingDailyQuota() < L.length) return out({ why: 'limit' });
  sent.setProperty(q.post, new Date().toISOString());
  const title = f.title.stringValue.replace(/\s+/g, ' ').trim(), count = each(L, { subject: 'SWEAR Clubs: ' + title, art: 'announcement', title: title, text: f.body.stringValue.trim(), by: f.by.stringValue, button: 'Open My Club Page', link: CLUBS, foot: '' });
  return count ? out({ ok: true, count: count }) : out({ why: 'error' });
}

// A member invites a friend to apply. The words are fixed, so this can't be used to send anything else.
function refer(q, sent) {
  const m = read('referrals/' + q.post, q.token);
  if (!m) return out({ why: 'denied' });
  const f = m.fields, from = f.from.stringValue, to = f.to.stringValue, clean = t => t.replace(/[^\p{L}\p{M} '’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!EMAIL.test(to)) return out({ why: 'bad' });
  const mem = from === 'swear.sdusd@gmail.com' ? null : read('members/' + encodeURIComponent(from), q.token), a = read('site/apply', q.token);
  if (from !== 'swear.sdusd@gmail.com' && !mem) return out({ why: 'denied' });
  const due = a && a.fields.until ? new Date(a.fields.until.timestampValue) : null;
  if (!due || !a.fields.open.booleanValue || due < new Date()) return out({ why: 'closed' });
  const day = Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyyMMdd'), cache = CacheService.getScriptCache();
  const mine = 'r' + day + from, n = Number(cache.get(mine) || 0), all = JSON.parse(sent.getProperty('refsToday') || '{}'), total = all.day === day ? all.n : 0;
  if (n >= 5 || total >= 30 || MailApp.getRemainingDailyQuota() < 1) return out({ why: 'limit' });
  if (sent.getProperty('to:' + to)) return out({ why: 'already' });
  cache.put(mine, String(n + 1), 21600);
  sent.setProperty('refsToday', JSON.stringify({ day: day, n: total + 1 }));
  sent.setProperty('to:' + to, day);
  sent.setProperty(q.post, new Date().toISOString());
  const w = read('site/words', q.token), term = w && w.fields.term ? w.fields.term.stringValue.replace(/[^\w ]/g, '').slice(0, 40) : 'Spring 2027';
  const who = mem ? clean(mem.fields.name.stringValue) : 'The SWEAR Committee', hi = clean(f.name.stringValue) || 'there', link = 'https://swearsdusd.org/apply/?ref=' + q.post;
  const when = Utilities.formatDate(due, 'America/Los_Angeles', "EEEE, MMMM d 'at' h:mm a");
  const lines = ['Hi ' + hi + ',', who + (mem ? ' is on SWEAR and' : '') + ' thinks you’d be a great fit for the committee.', 'SWEAR is San Diego Unified’s student-led mental health committee. Representatives speak for their high schools, run wellness campaigns, and help classmates find support.', 'Applications for ' + term + ' are due ' + when + '.', 'Your application will be marked as a referral from ' + (mem ? who : 'us') + '. Please sign in with the same email address this invitation was sent to, so we can match it.'];
  const foot = 'Questions? Just reply to this email. If you don’t know ' + (mem ? who : 'us') + ' or aren’t interested, you can ignore it. We won’t send you another invitation.';
  const count = each([{ to: to, name: '' }], { subject: who + ' invited you to apply to SWEAR', art: 'invite', hi: 'Hi ' + hi + ',', title: '', text: lines.slice(1).join('\n\n'), button: 'Start Your Application', link: link, foot: foot });
  return count ? out({ ok: true, count: 1 }) : out({ why: 'error' });
}

// "You have an update." These words are fixed and never say what the news is, so nothing private is in the email.
// The one exception is a card a co-chair wrote and chose to send with the full message.
const ABOUT = {
  elig: 'It’s about next semester.', checkin: 'It’s about your attendance, and we need to hear back from you.', cleared: 'It’s about your attendance.',
  access: 'It’s about what you can see and do in the portal.', welcome: 'You’ve been added to the SWEAR Member Portal. Meeting links, dates and documents are all in there.',
  board: 'It’s about the Alumni Board.', meet: 'It’s about our meetings.', links: 'It’s about our links and documents.', guide: 'It’s about our teams and what we ask of reps.', test: 'This is only a test.',
  congrats: 'It’s good news!', thanks: 'Someone wants to say thank you.', remind: 'It’s a quick reminder.', warn: 'It’s important, so please read it soon.', news: 'We have something to share with you.'
};
// Every picture that can go on top of an email: color behind it, color of the words, and what it says.
const PICS = { update: ['#014fa0', '#ffffff', 'You Have an Update'], announcement: ['#014fa0', '#ffffff', 'SWEAR News'], message: ['#b2b636', '#0b0b10', 'A Message for You'], welcome: ['#f9b73a', '#0b0b10', 'Welcome to SWEAR'], alumni: ['#b72b69', '#ffffff', 'News for Alumni'], invite: ['#b72b69', '#ffffff', 'You’re Invited'], birthday: ['#e44729', '#ffffff', 'Happy Birthday!'], thanks: ['#b72b69', '#ffffff', 'Thank You!'], congrats: ['#b2b636', '#0b0b10', 'Congrats to You!'], remind: ['#f9b73a', '#0b0b10', 'A Quick Reminder'], warn: ['#e44729', '#0b0b10', 'Please Read This'], letter: ['#014fa0', '#ffffff', 'Student Wellness Education And Resources'] };
// What someone picked under "Top of the email": 'simple' for no picture, a name from PICS, or the usual one.
const topOf = (f, usual) => { const t = f.top ? f.top.stringValue : f.simple ? (f.simple.booleanValue ? 'simple' : usual === 'simple' ? 'letter' : '') : ''; return t === 'simple' || PICS[t] ? t : usual; };
// The picture that goes with each kind of update, when the email has the full message.
const LOOK = { congrats: 'congrats', thanks: 'thanks', remind: 'remind', warn: 'warn', news: 'announcement' };
function update(q, sent) {
  const ids = Array.isArray(q.ids) ? q.ids : [];
  if (!ids.length || ids.length > 100 || ids[0] !== q.post || ids.some(i => !/^[A-Za-z0-9]{10,40}$/.test(i))) return out({ why: 'bad' });
  const me = whose(q.token);
  const got = UrlFetchApp.fetchAll(ids.map(i => ({ url: DB + 'notices/' + i, headers: { Authorization: 'Bearer ' + q.token }, muteHttpExceptions: true })));
  const docs = got.map(r => r.getResponseCode() === 200 ? JSON.parse(r.getContentText()).fields : null);
  // Only the person who made the notices can send them, and only one kind at a time.
  if (docs.some(f => !f || f.from.stringValue !== me || f.kind.stringValue !== docs[0].kind.stringValue)) return out({ why: 'denied' });
  const kind = docs[0].kind.stringValue, about = ABOUT[kind === 'custom' ? (docs[0].style || {}).stringValue : kind], everyone = docs[0].to.stringValue === 'all';
  if (!about) return out({ why: 'bad' });
  // Names come from the member list, or from the alumni form for the Alumni Board. Without one, it just says Hi.
  let people;
  if (everyone) {
    const list = read('members?pageSize=300', q.token);
    if (!list) return out({ why: 'denied' });
    people = (list.documents || []).map(d => ({ to: decodeURIComponent(d.name.split('/').pop()), name: d.fields && d.fields.name ? d.fields.name.stringValue : '' })).filter(p => p.to !== me);
  } else {
    const box = kind === 'board' ? 'alumni/' : 'members/', who = UrlFetchApp.fetchAll(docs.map(f => ({ url: DB + box + encodeURIComponent(f.to.stringValue), headers: { Authorization: 'Bearer ' + q.token }, muteHttpExceptions: true })));
    people = docs.map((f, i) => { const d = who[i].getResponseCode() === 200 ? JSON.parse(who[i].getContentText()).fields : null; return { to: f.to.stringValue, name: d && d.name ? d.name.stringValue : '' }; });
  }
  people = people.filter((p, i) => EMAIL.test(p.to) && people.findIndex(o => o.to === p.to) === i);
  if (!people.length) return out({ why: 'empty' });
  if (MailApp.getRemainingDailyQuota() < people.length) return out({ why: 'limit' });
  sent.setProperty(q.post, new Date().toISOString());
  const board = kind === 'board', hello = kind === 'welcome';
  const v = k => docs[0][k] ? docs[0][k].stringValue.trim() : '';
  if (kind === 'custom' && docs[0].full && docs[0].full.booleanValue === true) {
    const title = v('title').replace(/\s+/g, ' '), lead = v('style') !== 'warn' ? 'SWEAR: ' : /^important/i.test(title) ? '' : 'Important: ';
    if (docs.some(f => f.title.stringValue !== docs[0].title.stringValue || f.body.stringValue !== docs[0].body.stringValue)) return out({ why: 'bad' });
    const n = each(people, {
      subject: lead + title, art: topOf(docs[0], LOOK[v('style')] || 'update'), title: title, text: v('body'), by: v('by'),
      button: docs[0].plain && docs[0].plain.booleanValue === true ? '' : 'See It in My Portal', link: SITE, foot: ''
    });
    return n ? out({ ok: true, count: n }) : out({ why: 'error' });
  }
  const count = each(people, {
    subject: hello ? 'Welcome to the SWEAR Portal' : (about === ABOUT.warn ? 'Important: ' : '') + 'You Have an Update ' + (board ? 'on the SWEAR Alumni Page' : 'in Your SWEAR Portal'),
    art: topOf(docs[0], board ? 'alumni' : hello ? 'welcome' : 'update'),
    title: '', text: (hello ? '' : 'There’s something new for you ' + (board ? 'on the alumni page' : 'in your portal') + '. ') + about, by: kind === 'custom' && docs[0].by ? docs[0].by.stringValue : '',
    button: hello ? 'Open My Portal' : 'See My Update', link: board ? 'https://swearsdusd.org/alumni/' : SITE, foot: 'Sign in with this email address. Questions? Just reply to this email.'
  });
  return count ? out({ ok: true, count: count }) : out({ why: 'error' });
}

// Who a sign-in belongs to. Always read something from the database with the same sign-in too, since that's what proves it's real.
function whose(token) {
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(token.split('.')[1])).getDataAsString()).email.toLowerCase();
}

function status(path, token) {
  return UrlFetchApp.fetch(DB + path, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true }).getResponseCode();
}

// Keeps a birthday so the morning email knows about it. People can only add or remove their own.
// Whoever manages the member list can also clear people who have left.
function remember(q, sent) {
  if (Array.isArray(q.gone)) {
    q.gone.slice(0, 50).filter(a => typeof a === 'string' && EMAIL.test(a)).forEach(a => { if (status('members/' + encodeURIComponent(a), q.token) === 404) sent.deleteProperty('bd:' + a); });
    return out({ ok: true });
  }
  const me = whose(q.token), path = 'birthdays/' + encodeURIComponent(me), code = status(path, q.token);
  if (code === 404) { sent.deleteProperty('bd:' + me); return out({ ok: true }); }
  const b = code === 200 ? read(path, q.token) : null, m = b ? read('members/' + encodeURIComponent(me), q.token) : null;
  if (!b) return out({ why: 'denied' });
  sent.setProperty('bd:' + me, JSON.stringify({ d: b.fields.d.stringValue, n: m && m.fields.name ? m.fields.name.stringValue : '' }));
  return out({ ok: true });
}

// The words co-chairs set in the portal. Anyone can read these, so it needs no sign-in.
function words() {
  const r = UrlFetchApp.fetch(DB + 'site/words', { muteHttpExceptions: true }), f = r.getResponseCode() === 200 ? JSON.parse(r.getContentText()).fields : {};
  return { sign: f.sign && f.sign.stringValue ? f.sign.stringValue : 'Your SWEAR Co-Chairs', on: !(f.bmail && f.bmail.booleanValue === false) };
}

function birthdays() {
  const w = words(), sent = PropertiesService.getScriptProperties(), all = sent.getProperties();
  if (!w.on) return;
  const now = Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd'), year = now.slice(0, 4), day = now.slice(5), leap = new Date(Number(year), 1, 29).getMonth() === 1;
  Object.keys(all).filter(k => k.indexOf('bd:') === 0).forEach(k => {
    const to = k.slice(3), b = JSON.parse(all[k]);
    if (b.d !== day && !(b.d === '02-29' && day === '02-28' && !leap)) return;
    if (all['bw:' + to] === year || MailApp.getRemainingDailyQuota() < 1) return;
    sent.setProperty('bw:' + to, year);
    each([{ to: to, name: b.n }], { subject: 'Happy Birthday' + (b.n ? ', ' + first(b.n) : '') + '!', art: 'birthday', title: '', text: 'Happy birthday! A special message is waiting for you in your SWEAR portal.', by: w.sign, button: 'Open My Message', link: SITE, foot: 'You’re getting this because you added your birthday to the portal. You can remove it at the bottom of your portal anytime.' });
  });
}

// A thank-you to one alum, in the words someone wrote on their response in the portal.
function thanks(q, sent) {
  const t = read('thankyous/' + q.post, q.token), f = t && t.fields;
  if (!f || f.from.stringValue !== whose(q.token)) return out({ why: 'denied' });
  const to = f.to.stringValue, a = read('alumni/' + encodeURIComponent(to), q.token);
  if (!a || !EMAIL.test(to)) return out({ why: 'denied' });
  if (MailApp.getRemainingDailyQuota() < 1) return out({ why: 'limit' });
  sent.setProperty(q.post, new Date().toISOString());
  const count = each([{ to: to, name: a.fields.name.stringValue }], {
    subject: 'Thank You for Catching Us Up', art: 'thanks', title: '', by: f.by.stringValue || 'SWEAR', text: f.body.stringValue.trim(),
    button: 'Go to the Alumni Page', link: 'https://swearsdusd.org/alumni/', foot: 'Sign in with this email address. Questions? Just reply to this email.'
  });
  return count ? out({ ok: true, count: 1 }) : out({ why: 'error' });
}

// A formal email to vendors, partners and other people outside SWEAR. The database only lets co-chairs write these.
function outside(q, sent) {
  const o = read('outside/' + q.post, q.token), f = o && o.fields;
  if (!f || f.from.stringValue !== whose(q.token)) return out({ why: 'denied' });
  const v = k => f[k].stringValue.trim(), to = (f.to.arrayValue.values || []).map(x => x.stringValue).filter((x, i, a) => EMAIL.test(x) && a.indexOf(x) === i);
  if (!to.length || to.length > 100) return out({ why: 'empty' });
  sent.setProperty(q.post, new Date().toISOString());
  const e = f.ev && f.ev.mapValue.fields, ev = e && { title: e.title.stringValue, start: new Date(e.start.stringValue), end: new Date(e.end.stringValue), place: e.place.stringValue.trim(), zoom: /^https:\/\//.test(e.zoom.stringValue) ? e.zoom.stringValue.trim() : '' };
  const subject = v('subject').replace(/\s+/g, ' '), html = letter(v('hi'), v('body'), v('by'), v('role'), ev, topOf(f, 'letter')), files = ev ? [{ name: 'SWEAR Invite.ics', type: 'application/ics; name="SWEAR Invite.ics"', text: ics(ev, q.post) }] : [];
  const plain = [v('hi'), v('body'), ev && [ev.title, span(ev), ev.place, ev.zoom && 'Zoom: ' + ev.zoom].filter(Boolean).join('\n'), 'Sincerely,', v('by') + (v('role') ? '\n' + v('role') : ''), 'Student Wellness Education And Resources Committee\nSan Diego Unified’s student-led mental health committee\nhttps://swearsdusd.org'].filter(Boolean).join('\n\n');
  let count = 0;
  const list = read('members?pageSize=300', q.token), ours = (list && list.documents || []).map(d => decodeURIComponent(d.name.split('/').pop()));
  to.forEach(t => {
    try {
      const m = gmail('messages/send', { raw: mime({ to: t, subject: subject, plain: plain, html: html, files: files }) });
      count++;
      // Remember the conversation, so replies to it show up under Partners. Emails to our own members and tests to ourselves don't count.
      if (t !== US && !ours.includes(t)) sent.setProperty('th:' + m.threadId, JSON.stringify({ to: t, at: Date.now() }));
    } catch (err) { console.error(err); }
  });
  CacheService.getScriptCache().removeAll(['inboxinbox', 'inboxother', 'inboxsent']);
  return count ? out({ ok: true, count: count }) : out({ why: 'error' });
}

// Talking to the SWEAR Gmail. It can read and send, but not delete anything.
const US = 'swear.sdusd@gmail.com', API = 'https://gmail.googleapis.com/gmail/v1/users/me/';
function gmail(path, body) {
  const r = UrlFetchApp.fetch(API + path, Object.assign({ headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true }, body ? { method: 'post', contentType: 'application/json', payload: JSON.stringify(body) } : {}));
  if (r.getResponseCode() !== 200) throw new Error('Gmail ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText());
}
// One email, written out the way mail servers read it.
function mime(m) {
  const b64 = t => Utilities.base64Encode(t, Utilities.Charset.UTF_8).replace(/(.{76})/g, '$1\r\n'), one = t => t.replace(/[\r\n]+/g, ' '), A = 'swear-a-' + Utilities.getUuid(), B = 'swear-b-' + Utilities.getUuid();
  const word = t => /^[\x20-\x7e]*$/.test(t) ? t : t.match(/[\s\S]{1,14}/gu).map(p => '=?UTF-8?B?' + Utilities.base64Encode(p, Utilities.Charset.UTF_8) + '?=').join('\r\n ');
  const part = (type, t) => ['Content-Type: ' + type, 'Content-Transfer-Encoding: base64', '', b64(t)].join('\r\n');
  const L = ['From: SWEAR Committee <' + US + '>', 'To: ' + one(m.to)].concat(m.cc && m.cc.length ? ['Cc: ' + one(m.cc.join(', '))] : [], ['Subject: ' + word(one(m.subject))]).concat(m.reply ? ['In-Reply-To: ' + one(m.reply), 'References: ' + one(m.refs || m.reply)] : [], ['MIME-Version: 1.0', 'Content-Type: multipart/mixed; boundary="' + A + '"', '', '--' + A, 'Content-Type: multipart/alternative; boundary="' + B + '"', '', '--' + B, part('text/plain; charset=UTF-8', m.plain), '--' + B, part('text/html; charset=UTF-8', m.html), '--' + B + '--']);
  (m.files || []).forEach(f => L.push('--' + A, 'Content-Disposition: attachment; filename="' + f.name + '"', part(f.type, f.text)));
  return Utilities.base64EncodeWebSafe(L.concat('--' + A + '--', '').join('\r\n'), Utilities.Charset.UTF_8);
}

// Calendar invites. The file is labeled application/ics because Gmail hides text/calendar ones. Times are always San Diego time.
const LA = 'America/Los_Angeles';
function span(ev) {
  const d = (x, f) => Utilities.formatDate(x, LA, f), day = 'EEEE, MMMM d, yyyy', same = d(ev.start, day) === d(ev.end, day);
  return d(ev.start, day) + ', ' + d(ev.start, 'h:mm a') + ' to ' + (same ? '' : d(ev.end, day) + ', ') + d(ev.end, 'h:mm a') + ' Pacific';
}
const stamp = x => Utilities.formatDate(x, 'UTC', "yyyyMMdd'T'HHmmss'Z'");
function ics(ev, id) {
  const s = t => t.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SWEAR//Portal//EN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', 'UID:' + id + '@swearsdusd.org', 'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + stamp(ev.start), 'DTEND:' + stamp(ev.end), 'SUMMARY:' + s(ev.title), ev.place || ev.zoom ? 'LOCATION:' + s(ev.place || ev.zoom) : '', ev.zoom ? 'DESCRIPTION:' + s('Join on Zoom: ' + ev.zoom) : '', 'ORGANIZER;CN=SWEAR:mailto:' + US, 'END:VEVENT', 'END:VCALENDAR'];
  // Calendar files want long lines broken up.
  return L.filter(Boolean).map(l => Array.from(l).reduce((r, c) => { const k = r.length - 1; (r[k].length >= 60) ? r.push(' ' + c) : r[k] += c; return r; }, ['']).join('\r\n')).join('\r\n') + '\r\n';
}
const google = ev => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(ev.title) + '&dates=' + stamp(ev.start) + '/' + stamp(ev.end) + '&location=' + encodeURIComponent(ev.place || ev.zoom) + (ev.zoom ? '&details=' + encodeURIComponent('Join on Zoom: ' + ev.zoom) : '');

// The inbox in the portal. Co-chairs and leadership see the whole SWEAR inbox. Anyone set to Partners Only just sees
// conversations that started from Write an Email.
function known(sent) {
  const all = sent.getProperties();
  return Object.keys(all).filter(k => k.indexOf('th:') === 0).map(k => Object.assign({ id: k.slice(3) }, JSON.parse(all[k]))).sort((a, b) => b.at - a.at);
}
// Sign-in codes, password resets and security alerts stay in Gmail. Someone could use one to get into the SWEAR account.
const secret = (from, subject) => /@(accounts\.google|github|swear-portal\.firebaseapp|squarespace|facebookmail|mail\.instagram|instagram|firebase|apple|id\.apple|zoom)\.(com|us)$/.test(addr(from)) || /(account|security|firebase|verif)[^@]*@google\.com$/.test(addr(from)) || /\b(passwords?|passcode|verification|verify|security (alert|code|key)|sign[- ]?in|log[- ]?in|one[- ]time|2-step|two[- ]factor|recovery|(access|confirmation|login) code|\d{4,8} is your)\b/i.test(subject);
const head = (m, k) => { const h = (m.payload.headers || []).find(x => x.name.toLowerCase() === k); return h ? h.value : ''; };
const addr = t => { const m = /<([^<>]+)>/.exec(t); return (m ? m[1] : t).trim().toLowerCase(); };
function words1(p) {
  const text = d => Utilities.newBlob(Utilities.base64DecodeWebSafe(d)).getDataAsString(), find = (x, type) => x.mimeType === type && x.body && x.body.data && !x.filename ? text(x.body.data) : (x.parts || []).reduce((r, y) => r || find(y, type), '');
  let t = find(p, 'text/plain');
  if (!t) t = find(p, 'text/html').replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '').replace(/<blockquote[\s\S]*$/i, '').replace(/<br[^>]*>|<\/(p|div|tr|li)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  // Leave out the copy of older emails that mail apps add underneath.
  t = t.replace(/\r/g, '').split(/\n\s*On [^\n]{6,200}(?:\n[^\n]{0,120})?wrote:\s*\n|\n-{2,} ?Original Message ?-{2,}|\n_{10,}\n|\nFrom: [^\n]+\n(?:Sent|Date): /)[0].split('\n').filter(l => !/^>/.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  // Tidy up what mail apps leave behind: picture names, links in brackets, invisible characters, and lines cut short at 70-some letters.
  t = t.replace(/[\u200b-\u200f\u2060\ufeff\u00ad\u034f]/g, '').replace(/\u00a0/g, ' ').replace(/\[(image|cid):[^\]]*\]/gi, '').replace(/ ?<(https?:\/\/|mailto:)[^>\s]+>/g, '').replace(/^[ \t]+|[ \t]+$/gm, '').replace(/^[-_=*]{4,}$/gm, '');
  t = t.split('\n').reduce((a, l) => { const p = a[a.length - 1]; if (p && p.length > 58 && p.length < 82 && l && !/^([-•*>]|\d+[.)])\s/.test(l) && !/[:]$/.test(p)) a[a.length - 1] = p + ' ' + l; else a.push(l); return a; }, []).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return t.slice(0, 5000);
}
const names = p => (p.filename ? [p.filename] : []).concat(...(p.parts || []).map(names));
const json = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const live = t => (t.messages || []).filter(m => !(m.labelIds || []).some(l => l === 'TRASH' || l === 'SPAM' || l === 'DRAFT'));
const hush = M => M.some(m => secret(head(m, 'from'), head(m, 'subject')));
const who = t => t.replace(/\s*<[^>]*>/, '').replace(/^"|"$/g, '').trim() || addr(t);
// Inbox is Gmail's Primary tab. Promotions, Social, Updates and Forums go under Other Mail. A search from Inbox looks through all of them.
const WHERE = (view, find) => view === 'sent' ? 'in:sent' : view === 'other' ? 'in:inbox -category:primary' : find ? 'in:inbox' : 'in:inbox category:primary';
// Everyone else on the newest message: who a Reply All also goes to, besides the main person.
const people = t => (t.match(/(?:"[^"]*"|[^,"])+/g) || []).map(x => x.trim()).filter(Boolean);
const others = (M, to) => { const last = M[M.length - 1]; return ['from', 'to', 'cc'].reduce((a, k) => a.concat(people(head(last, k))), []).map(addr).filter((a, i, L) => EMAIL.test(a) && a !== US && a !== to && L.indexOf(a) === i).slice(0, 25); };
const target = M => { const them = M.filter(m => addr(head(m, 'from')) !== US).pop(); return them ? addr(head(them, 'reply-to') || head(them, 'from')) : addr(people(head(M[0], 'to'))[0] || ''); };
function inbox(q, sent) {
  // 200 or 404 means the database lets this person see everything. 403 means it doesn't, so they only get partner emails, if that.
  const s = status('gate/mail', q.token), all = s === 200 || s === 404;
  if (!all && !read('outside?pageSize=1', q.token)) return out({ why: 'denied' });
  const auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, get = u => ({ url: API + u, headers: auth, muteHttpExceptions: true }), mine = known(sent);
  const blocked = r => { const c = r.getResponseCode(); if (c === 401 || c === 403) console.error(r.getContentText().slice(0, 300)); return c === 401 || c === 403; };
  if (q.open) {
    if (!/^[a-f0-9]{8,24}$/.test(q.open) || (!all && !mine.some(t => t.id === q.open))) return out({ why: 'denied' });
    const r = UrlFetchApp.fetch(API + 'threads/' + q.open + '?format=full', get('')); if (blocked(r)) return out({ why: 'gmail' });
    const M = r.getResponseCode() === 200 ? live(JSON.parse(r.getContentText())) : [];
    if (!M.length || hush(M)) return out({ why: 'gone' });
    const to = target(M);
    return json({ ok: true, to: to, others: others(M, to), messages: M.slice(-25).map(m => ({ us: addr(head(m, 'from')) === US, from: who(head(m, 'from')), email: addr(head(m, 'from')), at: Number(m.internalDate), to: people(head(m, 'to') + ',' + head(m, 'cc')).map(who).filter(Boolean).slice(0, 12), text: words1(m.payload), files: names(m.payload).slice(0, 8) })) });
  }
  const view = all && ['inbox', 'other', 'sent'].includes(q.view) ? q.view : 'partners', find = typeof q.find === 'string' ? q.find.slice(0, 80).trim() : '', page = /^[\w-]{1,40}$/.test(q.page || '') ? q.page : '';
  const cache = CacheService.getScriptCache(), key = 'inbox' + view, plain = !find && !page, had = plain && !q.fresh ? cache.get(key) : null;
  if (had) return ContentService.createTextOutput(had).setMimeType(ContentService.MimeType.JSON);
  let ids, next = '';
  if (view === 'partners') ids = mine.slice(0, find ? 60 : 30).map(t => t.id);
  else {
    const r = UrlFetchApp.fetch(API + 'threads?maxResults=25&q=' + encodeURIComponent(WHERE(view, find) + (find ? ' ' + find.replace(/[{}():"]/g, ' ') : '')) + (page ? '&pageToken=' + page : ''), get('')); if (blocked(r)) return out({ why: 'gmail' });
    const o = JSON.parse(r.getContentText()); ids = (o.threads || []).map(t => t.id); next = o.nextPageToken || '';
  }
  const got = ids.length ? UrlFetchApp.fetchAll(ids.map(i => get('threads/' + i + '?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject'))) : [];
  if (got.length && got.every(blocked)) return out({ why: 'gmail' });
  const L = got.map((r, i) => {
    const M = r.getResponseCode() === 200 ? live(JSON.parse(r.getContentText())) : []; if (!M.length || hush(M)) return null;
    const last = M[M.length - 1], them = M.filter(m => addr(head(m, 'from')) !== US).pop(), tidy = t => t.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    return { id: ids[i], subject: head(M[0], 'subject'), who: them ? who(head(them, 'from')) : 'To ' + who(head(M[0], 'to').split(',')[0]), at: Number(last.internalDate), n: M.length, us: addr(head(last, 'from')) === US, unread: M.some(m => (m.labelIds || []).includes('UNREAD')), partner: mine.some(t => t.id === ids[i]), bit: tidy(last.snippet || '').slice(0, 140) };
  }).filter(t => t && (view !== 'partners' || !find || (t.subject + ' ' + t.who + ' ' + t.bit).toLowerCase().includes(find.toLowerCase()))).sort((a, b) => b.at - a.at);
  const text = JSON.stringify({ ok: true, all: all, view: view, next: next, threads: L });
  // What's kept for a minute is the same for everyone who can see that view, apart from whether they can see the others.
  if (plain && view !== 'partners' && text.length < 30000) cache.put(key, text, 60);
  return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
}
// Names and addresses for the suggestions in Write an Email: people we've written to, and people who've written to us.
// Only someone who can see the whole inbox can ask. It's kept for six hours, since looking through the Gmail takes a little while.
function contacts(q) {
  const s = status('gate/mail', q.token); if (s !== 200 && s !== 404) return out({ why: 'denied' });
  const cache = CacheService.getScriptCache(), had = cache.get('contacts'); if (had) return ContentService.createTextOutput(had).setMimeType(ContentService.MimeType.JSON);
  const auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, get = u => ({ url: API + u, headers: auth, muteHttpExceptions: true }), by = {}, ids = {};
  // The portal started sending its own emails in late December 2026, so older mail is looked up separately or those would crowd it out.
  [['in:sent', 120], ['in:sent before:2026/12/26', 250], ['in:inbox category:primary', 250]].forEach(([w, n]) => { const r = UrlFetchApp.fetch(API + 'messages?maxResults=' + n + '&q=' + encodeURIComponent(w), get('')); if (r.getResponseCode() === 200) (JSON.parse(r.getContentText()).messages || []).forEach(m => { ids[m.id] = 1; }); });
  const all = Object.keys(ids), robot = /(no-?_?reply|do-?not-?reply|mailer-daemon|postmaster|notifications?|newsletter|bounces?|unsubscribe|automated)[^@]*@|@(docs|groups|calendar|resource)[-.\w]*google\.com$/i;
  let missed = 0;
  for (let i = 0; i < all.length; i += 40) {
    if (i) Utilities.sleep(400);
    UrlFetchApp.fetchAll(all.slice(i, i + 40).map(x => get('messages/' + x + '?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Cc'))).forEach(r => {
      if (r.getResponseCode() !== 200) { missed++; return; }
      const m = JSON.parse(r.getContentText()), from = head(m, 'from'), L = addr(from) === US ? people(head(m, 'to') + ',' + head(m, 'cc')) : [from];
      L.forEach(p => { const e = addr(p), n = /</.test(p) ? who(p) : ''; if (!EMAIL.test(e) || e === US || robot.test(e) || secret(e, '')) return; const o = by[e] = by[e] || { e: e, n: '', t: 0 }; if (n && n.toLowerCase() !== e && (!o.n || Number(m.internalDate) > o.t)) o.n = n.slice(0, 60); o.t = Math.max(o.t, Number(m.internalDate)); });
    });
  }
  if (all.length && missed === all.length) return out({ why: 'gmail' });
  const text = JSON.stringify({ ok: true, people: Object.keys(by).map(k => by[k]).sort((a, b) => b.t - a.t).slice(0, 500) });
  if (text.length < 60000) cache.put('contacts', text, missed > all.length / 4 ? 600 : 21600);
  return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
}
function respond(q, sent) {
  const o = read('replies/' + q.post, q.token), f = o && o.fields;
  if (!f || f.from.stringValue !== whose(q.token)) return out({ why: 'denied' });
  const id = f.thread.stringValue;
  if (!/^[a-f0-9]{8,24}$/.test(id)) return out({ why: 'denied' });
  const M = live(gmail('threads/' + id + '?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Cc&metadataHeaders=Reply-To&metadataHeaders=Subject&metadataHeaders=Message-ID&metadataHeaders=References')), last = M[M.length - 1], to = M.length ? target(M) : '', cc = M.length && f.all && f.all.booleanValue ? others(M, to) : [];
  if (!M.length || !EMAIL.test(to) || hush(M)) return out({ why: 'bad' });
  sent.setProperty(q.post, new Date().toISOString());
  const v = k => f[k].stringValue.trim(), mid = head(last, 'message-id'), subject = head(M[0], 'subject');
  gmail('messages/send', { threadId: id, raw: mime({ to: to, cc: cc, subject: /^re:/i.test(subject) ? subject : 'Re: ' + subject, reply: mid, refs: (head(last, 'references') + ' ' + mid).trim(), html: letter('', v('body'), v('by'), v('role'), null, topOf(f, 'simple')), plain: v('body') + '\n\n' + v('by') + (v('role') ? '\n' + v('role') : '') + '\nhttps://swearsdusd.org' }) });
  CacheService.getScriptCache().removeAll(['inboxinbox', 'inboxother', 'inboxsent']);
  return out({ ok: true, count: 1 });
}

// Pieces both kinds of email share.
const FONT = "font-family:Funnel,'Funnel Display','Helvetica Neue',Helvetica,Arial,sans-serif;", PIC = 'https://swearsdusd.org/img/email/';
const TOP = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><style>@font-face{font-family:Funnel;src:url(https://swearsdusd.org/fonts/funnel.woff2) format("woff2");font-weight:300 800}@media(max-width:480px){.pad{padding-left:22px!important;padding-right:22px!important}}</style></head>';
const safe = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const links = t => safe(t).replace(/https:\/\/[^\s<]+[^\s<.,!?)]/g, u => '<a href="' + u + '" style="color:#014fa0;font-weight:600">' + u + '</a>');
// Blank lines make paragraphs, and lines that start with a dash make a bulleted list.
function rich(text) {
  return text.trim().split(/\n{2,}/).map(b => {
    let html = '', line = [], items = [];
    const words = () => { if (line.length) html += '<p style="margin:0 0 18px">' + line.map(links).join('<br>') + '</p>'; line = []; }, list = () => { if (items.length) html += '<ul style="margin:0 0 18px;padding:0 0 0 22px">' + items.map(i => '<li style="margin:0 0 8px;padding-left:4px">' + links(i) + '</li>').join('') + '</ul>'; items = []; };
    b.split('\n').forEach(l => { const m = /^\s*[-•*]\s+(.+)/.exec(l); if (m) { words(); items.push(m[1]); } else { list(); line.push(l); } });
    words(); list(); return html;
  }).join('');
}
// Everything sits on plain white, lined up on the left like an email someone typed. Simple has no header at all, just a signature.
// For letters, Colorful adds a banner on top. Announcements and updates have their own colorful look, in party().
const INK = '#1a1a1a', SOFT = '#5f6368', LINE = '1px solid #e3e3e6', BLUE = '#014fa0';
const shell = (preview, top, inside) => TOP + '<body style="margin:0;padding:0;background:#ffffff">' + (preview ? '<div style="display:none;max-height:0;overflow:hidden">' + safe(preview.slice(0, 110)) + '</div>' : '') +
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;text-align:left;color:' + INK + ';' + FONT + '">' + (top ? '<tr><td style="padding:0 0 28px">' + top + '</td></tr>' : '') + '<tr><td style="padding:' + (top ? '0' : '8px') + ' 4px 24px;font-size:16px;line-height:1.65;' + FONT + '">' + inside + '</td></tr></table></body></html>';
const banner = art => '<div style="background:' + PICS[art][0] + '"><img src="' + PIC + art + '.png" width="600" alt="' + safe(PICS[art][2]) + '" style="display:block;width:100%;height:auto;border:0;color:' + PICS[art][1] + ';font-size:28px;font-weight:bold;line-height:1.15;' + FONT + '"></div>';
const link = (u, t) => '<a href="' + safe(u) + '" style="color:' + BLUE + ';font-weight:600">' + t + '</a>';
// Name, title, and who we are, with the logo beside it.
const signed = (by, role) => '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:30px 0 0"><tr><td width="50" valign="top" style="padding-top:3px"><img src="' + PIC + 'logo.png" width="34" alt="" style="display:block;border:0"></td><td style="font-size:14px;line-height:1.5;color:' + SOFT + ';' + FONT + '">' +
  (by ? '<b style="font-size:16px;font-weight:600;color:' + INK + '">' + safe(by) + '</b><br>' : '') + (role ? safe(role) + '<br>' : '') + 'Student Wellness Education And Resources<br>San Diego Unified’s student-led mental health committee<br><a href="https://swearsdusd.org" style="color:' + BLUE + ';text-decoration:none">swearsdusd.org</a></td></tr></table>';

// Letters to vendors, partners and everyone else who writes to SWEAR.
function letter(hi, body, by, role, ev, top) {
  return shell('', top === 'simple' ? '' : banner(top), (hi ? '<p style="margin:0 0 18px">' + safe(hi) + '</p>' : '') + rich(body) +
    (ev ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 26px"><tr><td style="border-top:' + LINE + ';border-bottom:' + LINE + ';padding:18px 0 20px;font-size:16px;line-height:1.6;' + FONT + '"><b style="font-size:18px;font-weight:600">' + safe(ev.title) + '</b><br>' + safe(span(ev)) + (ev.place ? '<br>' + safe(ev.place) : '') + '<br>' + (ev.zoom ? link(ev.zoom, 'Join on Zoom') + ' &nbsp;&nbsp; ' : '') + link(google(ev), 'Add to Google Calendar') + '<br><span style="font-size:14px;color:' + SOFT + '">For Apple Calendar or Outlook, open the attached invite.</span></td></tr></table>' : '') +
    (hi ? '<p style="margin:0">Sincerely,</p>' : '') + signed(by, role));
}

// Sends everyone their own copy, so it can use their name and no one sees anyone else's address.
function each(people, m) {
  let count = 0;
  people.forEach(p => {
    const hi = m.hi || (p.name ? 'Hi ' + first(p.name) + ',' : 'Hi,');
    try {
      MailApp.sendEmail({ to: p.to, name: 'SWEAR Committee', replyTo: 'swear.sdusd@gmail.com', subject: m.subject,
        body: [hi, m.title, m.text, m.by, m.button && m.button + ': ' + m.link, m.foot].filter(Boolean).join('\n\n'), htmlBody: page(hi, m) });
      count++;
    } catch (err) { console.error(err); }
  });
  return count;
}

// "Ms. Lee" stays whole. Everyone else goes by their first name.
function first(name) {
  const n = name.replace(/\s+/g, ' ').trim();
  return /^(Ms|Mrs|Mr|Mx|Dr)\.? /.test(n) ? n : n.split(' ')[0];
}

function read(path, token) {
  const r = UrlFetchApp.fetch(DB + path, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  return r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : null;
}

// The look of every email. The picture on top is made in email-banners.html.
function page(hi, m) {
  if (m.art !== 'simple') return party(hi, m);
  return shell(m.text, '', '<p style="margin:0 0 18px">' + safe(hi) + '</p>' + (m.title ? '<h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;letter-spacing:-.015em;font-weight:600">' + safe(m.title) + '</h1>' : '') + rich(m.text) +
    (m.button ? '<p style="margin:0">' + link(m.link, safe(m.button)) + '</p>' : '') + signed(m.by) + (m.foot ? '<p style="margin:26px 0 0;padding:14px 0 0;border-top:' + LINE + ';font-size:13px;line-height:1.5;color:' + SOFT + '">' + safe(m.foot) + '</p>' : ''));
}
const FIVE = ['#e44729', '#f9b73a', '#b2b636', '#014fa0', '#b72b69'];
const stripe = h => '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' + FIVE.map(c => '<td width="20%" style="background:' + c + ';height:' + h + 'px;line-height:' + h + 'px;font-size:0">&nbsp;</td>').join('') + '</tr></table>';
const tag = (by, role) => by ? '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 0"><tr><td width="6" style="background:#f9b73a;border-radius:6px;font-size:0">&nbsp;</td><td style="padding:2px 0 2px 14px;font-size:17px;line-height:1.35;' + FONT + '"><b style="font-weight:600;font-size:19px">' + safe(by) + '</b>' + (role ? '<br>' + safe(role) : '') + '</td></tr></table>' : '';
// The colorful look for reps and alumni: banner, card, big button.
function party(hi, m) {
  const [fill, ink, alt] = PICS[m.art];
  return TOP + '<body style="margin:0;padding:0;background:#f7c5c4"><div style="display:none;max-height:0;overflow:hidden">' + safe(m.text.slice(0, 110)) + '</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7c5c4"><tr><td align="center" style="padding:28px 12px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left;background:#ffffff;border-radius:28px;overflow:hidden;color:#0b0b10;' + FONT + '">' +
    '<tr><td>' + '<div style="background:' + fill + ';border-radius:28px 28px 0 0"><img src="' + PIC + m.art + '.png" width="560" alt="' + safe(alt) + '" style="display:block;width:100%;height:auto;border:0;border-radius:28px 28px 0 0;color:' + ink + ';font-size:34px;font-weight:bold;line-height:1.1;' + FONT + '"></div>' + '</td></tr>' +
    '<tr><td class="pad" style="padding:34px 36px 40px;font-size:18px;line-height:1.55;' + FONT + '">' +
    '<p style="margin:0 0 16px;font-size:' + (m.title ? '18px' : '26px;letter-spacing:-.02em') + ';font-weight:500">' + safe(hi) + '</p>' +
    (m.title ? '<h1 style="margin:0 0 16px;font-size:32px;line-height:1.12;letter-spacing:-.03em;font-weight:600">' + safe(m.title) + '</h1>' : '') + rich(m.text) + tag(m.by) +
    (m.button ? '<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px"><tr><td style="background:#f9b73a;border-radius:99px"><a href="' + m.link + '" style="display:inline-block;padding:16px 30px;color:#0b0b10;text-decoration:none;font-size:18px;font-weight:600;' + FONT + '">' + safe(m.button) + '</a></td></tr></table>' : '') + '</td></tr>' +
    '<tr><td>' + stripe(8) + '</td></tr>' +
    '<tr><td class="pad" style="background:#0b0b10;color:#ffffff;padding:24px 36px 28px;border-radius:0 0 28px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="66" valign="top"><img src="' + PIC + 'logo.png" width="50" alt="SWEAR" style="display:block;border:0"></td>' +
    '<td style="font-size:14px;line-height:1.5;color:#ffffff;' + FONT + '"><b style="font-weight:600">Student Wellness Education And Resources</b><br>San Diego Unified’s student-led mental health committee<br><a href="https://swearsdusd.org" style="color:#f9b73a">swearsdusd.org</a> &nbsp; <a href="https://www.instagram.com/swear.sdusd/" style="color:#f9b73a">@swear.sdusd</a>' +
    (m.foot ? '<p style="margin:14px 0 0;color:#ffffff">' + safe(m.foot) + '</p>' : '') + '</td></tr></table></td></tr></table></td></tr></table></body></html>';
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
