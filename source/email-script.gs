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
    if (typeof q.token !== 'string' || !/^[A-Za-z0-9]{10,40}$/.test(q.post || '') || !['posts', 'notes', 'asks', 'refs', 'notices', 'bday', 'thanks', 'outside'].includes(q.kind)) return out({ why: 'bad' });
    lock.waitLock(150000);
    const sent = PropertiesService.getScriptProperties();
    if (sent.getProperty(q.post)) return out({ why: 'already' });
    if (q.kind === 'asks') return ask(q, sent);
    if (q.kind === 'refs') return refer(q, sent);
    if (q.kind === 'notices') return update(q, sent);
    if (q.kind === 'bday') return remember(q, sent);
    if (q.kind === 'thanks') return thanks(q, sent);
    if (q.kind === 'outside') return outside(q, sent);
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
      subject: 'SWEAR: ' + title, art: only ? 'message' : 'announcement', alt: only ? 'A Message for You' : 'SWEAR News', title: title, text: text, by: by,
      button: 'Open the Portal', link: SITE, foot: only ? 'This message was sent to you, not to the whole committee.' : 'You’re getting this because you’re on the SWEAR rep list. Please keep it inside the committee.'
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
  const m = read('asks/' + q.post, q.token);
  if (!m) return out({ why: 'denied' });
  const f = m.fields, from = f.from.stringValue, name = f.name.stringValue.replace(/\s+/g, ' ').trim();
  const cache = CacheService.getScriptCache(), key = 'n' + from, n = Number(cache.get(key) || 0);
  if (n >= 5 || MailApp.getRemainingDailyQuota() < 1) return out({ why: 'limit' });
  cache.put(key, String(n + 1), 21600);
  sent.setProperty(q.post, new Date().toISOString());
  MailApp.sendEmail({
    to: 'swear.sdusd@gmail.com', replyTo: from, name: 'SWEAR Member Portal',
    subject: 'Portal: ' + f.topic.stringValue + ', from ' + name,
    body: f.body.stringValue + '\n\n' + name + '\n' + from + '\n\nReply to this email to answer, or open the portal: ' + SITE
  });
  return out({ ok: true, count: 1 });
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
  const count = each([{ to: to, name: '' }], { subject: who + ' invited you to apply to SWEAR', art: 'invite', alt: 'You’re Invited', hi: 'Hi ' + hi + ',', title: '', text: lines.slice(1).join('\n\n'), button: 'Start Your Application', link: link, foot: foot });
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
      subject: lead + title, art: 'update', alt: 'You Have an Update', title: title, text: v('body'), by: v('by'),
      button: docs[0].plain && docs[0].plain.booleanValue === true ? '' : 'See It in My Portal', link: SITE, foot: everyone ? 'You’re getting this because you’re on the SWEAR rep list. Please keep it inside the committee.' : 'This message was sent to you, not to the whole committee. Questions? Just reply to this email.'
    });
    return n ? out({ ok: true, count: n }) : out({ why: 'error' });
  }
  const count = each(people, {
    subject: hello ? 'Welcome to the SWEAR Portal' : (about === ABOUT.warn ? 'Important: ' : '') + 'You Have an Update ' + (board ? 'on the SWEAR Alumni Page' : 'in Your SWEAR Portal'),
    art: board ? 'alumni' : hello ? 'welcome' : 'update', alt: board ? 'News for SWEAR Alumni' : hello ? 'Welcome to SWEAR' : 'You Have an Update',
    title: '', text: (hello ? '' : 'There’s something new for you ' + (board ? 'on the alumni page' : 'in your portal') + '. ') + about, by: kind === 'custom' && docs[0].by ? docs[0].by.stringValue : '',
    button: hello ? 'Open My Portal' : 'See My Update', link: board ? 'https://swearsdusd.org/alumni/' : SITE, foot: 'Sign in with the Google account for this email address. Questions? Just reply to this email.'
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
    each([{ to: to, name: b.n }], { subject: 'Happy Birthday' + (b.n ? ', ' + first(b.n) : '') + '!', art: 'birthday', alt: 'Happy Birthday', title: '', text: 'Happy birthday! A special message is waiting for you in your SWEAR portal.', by: w.sign, button: 'Open My Message', link: SITE, foot: 'You’re getting this because you added your birthday to the portal. You can remove it at the bottom of your portal anytime.' });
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
    subject: 'Thank You for Catching Us Up', art: 'thanks', alt: 'Thank You', title: '', by: f.by.stringValue || 'SWEAR', text: f.body.stringValue.trim(),
    button: 'Go to the Alumni Page', link: 'https://swearsdusd.org/alumni/', foot: 'Sign in with the Google account for this email address. Questions? Just reply to this email.'
  });
  return count ? out({ ok: true, count: 1 }) : out({ why: 'error' });
}

// A formal email to vendors, partners and other people outside SWEAR. The database only lets co-chairs write these.
function outside(q, sent) {
  const o = read('outside/' + q.post, q.token), f = o && o.fields;
  if (!f || f.from.stringValue !== whose(q.token)) return out({ why: 'denied' });
  const v = k => f[k].stringValue.trim(), to = (f.to.arrayValue.values || []).map(x => x.stringValue).filter((x, i, a) => EMAIL.test(x) && a.indexOf(x) === i);
  if (!to.length || to.length > 20) return out({ why: 'empty' });
  if (MailApp.getRemainingDailyQuota() < to.length) return out({ why: 'limit' });
  sent.setProperty(q.post, new Date().toISOString());
  const subject = v('subject').replace(/\s+/g, ' '), html = letter(v('hi'), v('body'), v('by'), v('role'));
  const plain = [v('hi'), v('body'), 'Sincerely,', v('by') + (v('role') ? '\n' + v('role') : ''), 'Student Wellness Education And Resources Committee\nSan Diego Unified’s student-led mental health committee\nhttps://swearsdusd.org'].join('\n\n');
  let count = 0;
  to.forEach(t => { try { MailApp.sendEmail({ to: t, name: 'SWEAR Committee', replyTo: 'swear.sdusd@gmail.com', subject: subject, body: plain, htmlBody: html }); count++; } catch (err) { console.error(err); } });
  return count ? out({ ok: true, count: count }) : out({ why: 'error' });
}

// The formal letter look, quieter than the emails reps get.
function letter(hi, body, by, role) {
  const s = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rich = t => s(t).replace(/https:\/\/[^\s<]+[^\s<.,!?)]/g, u => '<a href="' + u + '" style="color:#014fa0">' + u + '</a>').replace(/\n/g, '<br>');
  const font = "font-family:Funnel,'Funnel Display','Helvetica Neue',Helvetica,Arial,sans-serif;", p = t => '<p style="margin:0 0 20px">' + t + '</p>';
  const bar = ['#e44729', '#f9b73a', '#b2b636', '#014fa0', '#b72b69'].map(c => '<td width="20%" style="background:' + c + ';height:8px;line-height:8px;font-size:0">&nbsp;</td>').join('');
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><style>@font-face{font-family:Funnel;src:url(https://swearsdusd.org/fonts/funnel.woff2) format("woff2");font-weight:300 800}</style></head>' +
    '<body style="margin:0;padding:0;background:#ffffff"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 12px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;text-align:left;color:#0b0b10;' + font + '">' +
    '<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' + bar + '</tr></table></td></tr>' +
    '<tr><td style="padding:26px 12px 22px;border-bottom:1px solid #d9d9dc"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="58" valign="middle"><img src="https://swearsdusd.org/img/email/logo.png" width="40" alt="SWEAR" style="display:block;border:0"></td>' +
    '<td valign="middle" style="line-height:1.3;' + font + '"><b style="font-size:19px;font-weight:600">Student Wellness Education And Resources</b><br><span style="font-size:15px">San Diego Unified’s student-led mental health committee</span></td></tr></table></td></tr>' +
    '<tr><td style="padding:30px 12px 14px;font-size:17px;line-height:1.6;' + font + '">' + p(s(hi)) + p(rich(body)) + p('Sincerely,') + p('<b style="font-weight:600">' + s(by) + '</b>' + (role ? '<br>' + s(role) : '')) + '</td></tr>' +
    '<tr><td style="padding:18px 12px 24px;border-top:1px solid #d9d9dc;font-size:14px;line-height:1.6;' + font + '"><a href="https://swearsdusd.org" style="color:#014fa0">swearsdusd.org</a> &nbsp; <a href="mailto:swear.sdusd@gmail.com" style="color:#014fa0">swear.sdusd@gmail.com</a></td></tr></table></td></tr></table></body></html>';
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
  const s = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rich = t => s(t).replace(/https:\/\/[^\s<]+[^\s<.,!?)]/g, u => '<a href="' + u + '" style="color:#014fa0;font-weight:bold">' + u + '</a>').replace(/\n/g, '<br>');
  const font = "font-family:Funnel,'Funnel Display','Helvetica Neue',Helvetica,Arial,sans-serif;", fill = { update: '#014fa0', announcement: '#014fa0', message: '#b2b636', welcome: '#f9b73a', alumni: '#b72b69', invite: '#b72b69', birthday: '#e44729', thanks: '#b72b69' }[m.art], ink = /message|welcome/.test(m.art) ? '#0b0b10' : '#ffffff';
  const bar = ['#e44729', '#f9b73a', '#b2b636', '#014fa0', '#b72b69'].map(c => '<td style="background:' + c + ';height:8px;line-height:8px;font-size:0">&nbsp;</td>').join('');
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><style>@font-face{font-family:Funnel;src:url(https://swearsdusd.org/fonts/funnel.woff2) format("woff2");font-weight:300 800}</style></head>' +
    '<body style="margin:0;padding:0;background:#f7c5c4"><div style="display:none;max-height:0;overflow:hidden">' + s(m.text.slice(0, 110)) + '</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7c5c4"><tr><td align="center" style="padding:28px 12px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:28px;overflow:hidden;color:#0b0b10;' + font + '">' +
    '<tr><td style="background:' + fill + ';border-radius:28px 28px 0 0"><img src="https://swearsdusd.org/img/email/' + m.art + '.png" width="560" alt="' + s(m.alt) + '" style="display:block;width:100%;height:auto;border:0;border-radius:28px 28px 0 0;color:' + ink + ';font-size:34px;font-weight:bold;line-height:1.1;' + font + '"></td></tr>' +
    '<tr><td style="padding:32px 32px 36px;font-size:18px;line-height:1.5">' +
    '<p style="margin:0 0 16px;font-size:' + (m.title ? '18px' : '26px;letter-spacing:-.02em') + ';font-weight:500">' + s(hi) + '</p>' +
    (m.title ? '<h1 style="margin:0 0 14px;font-size:30px;line-height:1.12;letter-spacing:-.03em;font-weight:600">' + s(m.title) + '</h1>' : '') +
    '<p style="margin:0">' + rich(m.text) + '</p>' + (m.by ? '<p style="margin:18px 0 0;font-weight:600">' + s(m.by) + '</p>' : '') +
    (m.button ? '<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px"><tr><td style="background:#f9b73a;border-radius:99px"><a href="' + m.link + '" style="display:inline-block;padding:16px 30px;color:#0b0b10;text-decoration:none;font-size:18px;font-weight:600;' + font + '">' + s(m.button) + '</a></td></tr></table>' : '') + '</td></tr>' +
    '<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' + bar + '</tr></table></td></tr>' +
    '<tr><td style="background:#0b0b10;color:#ffffff;padding:24px 32px 28px;border-radius:0 0 28px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="66" valign="top"><img src="https://swearsdusd.org/img/email/logo.png" width="50" alt="SWEAR" style="display:block;border:0"></td>' +
    '<td style="font-size:14px;line-height:1.5;color:#ffffff;' + font + '"><b style="font-weight:600">Student Wellness Education And Resources</b><br>San Diego Unified’s student-led mental health committee<br><a href="https://swearsdusd.org" style="color:#f9b73a">swearsdusd.org</a> &nbsp; <a href="https://www.instagram.com/swear.sdusd/" style="color:#f9b73a">@swear.sdusd</a>' +
    '<p style="margin:14px 0 0;color:#ffffff">' + s(m.foot) + '</p></td></tr></table></td></tr></table></td></tr></table></body></html>';
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
