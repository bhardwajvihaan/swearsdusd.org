// Emails a portal announcement to everyone on the rep list, or a private message to the people it names.
// It holds no secrets: the editor's own sign-in is what lets it read the list.
const DB = 'https://firestore.googleapis.com/v1/projects/swear-portal/databases/(default)/documents/';
const SITE = 'https://swearsdusd.org/portal/';

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const q = JSON.parse(e.postData.contents);
    if (typeof q.token !== 'string' || !/^[A-Za-z0-9]{10,40}$/.test(q.post || '') || !['posts', 'notes', 'asks', 'refs', 'notices'].includes(q.kind)) return out({ why: 'bad' });
    lock.waitLock(20000);
    const sent = PropertiesService.getScriptProperties();
    if (sent.getProperty(q.post)) return out({ why: 'already' });
    if (q.kind === 'asks') return ask(q, sent);
    if (q.kind === 'refs') return refer(q, sent);
    if (q.kind === 'notices') return update(q, sent);
    // Only editors can read the full list, so this fails for anyone else.
    const list = read('members?pageSize=300', q.token);
    const post = read(q.kind + '/' + q.post, q.token);
    if (!list || !post) return out({ why: 'denied' });
    const only = q.kind === 'notes' ? (post.fields.to.arrayValue.values || []).map(v => v.stringValue) : null;
    const to = (list.documents || []).map(d => decodeURIComponent(d.name.split('/').pop()))
      .filter(a => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(a) && (!only || only.includes(a)));
    if (!to.length) return out({ why: 'empty' });
    const size = 49, one = to.length === 1, groups = one ? 0 : Math.ceil(to.length / size);
    if (MailApp.getRemainingDailyQuota() < to.length + groups) return out({ why: 'limit' });
    const f = post.fields, title = f.title.stringValue.replace(/\s+/g, ' ').trim();
    const by = f.by ? f.by.stringValue : 'SWEAR', all = f.body.stringValue.trim();
    const text = all.length > 400 ? all.slice(0, 400).replace(/\s+\S*$/, '') + '…' : all;
    sent.setProperty(q.post, new Date().toISOString());
    for (let i = 0; i < to.length; i += size) {
      MailApp.sendEmail({
        to: one ? to[0] : 'swear.sdusd@gmail.com', bcc: one ? '' : to.slice(i, i + size).join(','), name: 'SWEAR Committee',
        subject: 'SWEAR: ' + title,
        body: title + '\n\n' + text + '\n\n' + by + '\n\nSee more in the portal: ' + SITE,
        htmlBody: page(title, text, by, !!only)
      });
    }
    return out({ ok: true, count: to.length });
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
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)) return out({ why: 'bad' });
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
  MailApp.sendEmail({ to: to, name: 'SWEAR Committee', replyTo: 'swear.sdusd@gmail.com', subject: who + ' invited you to apply to SWEAR',
    body: lines.join('\n\n') + '\n\nApply here: ' + link + '\n\n' + foot,
    htmlBody: '<div style="max-width:560px;margin:0 auto;font-family:Helvetica,Arial,sans-serif;color:#0b0b10"><div style="background:#b72b69;color:#ffffff;padding:32px 28px;border-radius:24px 24px 0 0;font-size:28px;line-height:1.15;font-weight:bold">You’re Invited to Apply to SWEAR</div><div style="background:#ffffff;border:1px solid #dddddd;border-top:0;border-radius:0 0 24px 24px;padding:28px;font-size:17px;line-height:1.5">' + lines.map(x => '<p style="margin:0 0 16px">' + x + '</p>').join('') + '<a href="' + link + '" style="display:inline-block;margin:10px 0 0;background:#f9b73a;color:#0b0b10;text-decoration:none;font-weight:bold;padding:15px 26px;border-radius:99px">Start Your Application</a><p style="margin:28px 0 0;font-size:14px;color:#555555">' + foot + '</p></div></div>' });
  return out({ ok: true, count: 1 });
}

// "You have an update." The words are fixed and never say what the news is, so nothing private is in the email.
const ABOUT = {
  elig: 'It’s about next semester.', checkin: 'It’s about your attendance, and we need to hear back from you.', cleared: 'It’s about your attendance.',
  access: 'It’s about what you can see and do in the portal.', welcome: 'You’ve been added to the SWEAR Member Portal. Meeting links, dates and documents are all in there.',
  board: 'It’s about the Alumni Board.', meet: 'It’s about our meetings.', links: 'It’s about our links and documents.', guide: 'It’s about our teams and what we ask of reps.', test: 'This is only a test.'
};
function update(q, sent) {
  const ids = Array.isArray(q.ids) ? q.ids : [];
  if (!ids.length || ids.length > 100 || ids[0] !== q.post || ids.some(i => !/^[A-Za-z0-9]{10,40}$/.test(i))) return out({ why: 'bad' });
  const me = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(q.token.split('.')[1])).getDataAsString()).email.toLowerCase();
  const got = UrlFetchApp.fetchAll(ids.map(i => ({ url: DB + 'notices/' + i, headers: { Authorization: 'Bearer ' + q.token }, muteHttpExceptions: true })));
  const docs = got.map(r => r.getResponseCode() === 200 ? JSON.parse(r.getContentText()).fields : null);
  // Only the person who made the notices can send them, and only one kind at a time.
  if (docs.some(f => !f || f.from.stringValue !== me || f.kind.stringValue !== docs[0].kind.stringValue)) return out({ why: 'denied' });
  const kind = docs[0].kind.stringValue, about = ABOUT[kind], everyone = docs[0].to.stringValue === 'all';
  if (!about) return out({ why: 'bad' });
  let to = docs.map(f => f.to.stringValue);
  if (everyone) {
    const list = read('members?pageSize=300', q.token);
    if (!list) return out({ why: 'denied' });
    to = (list.documents || []).map(d => decodeURIComponent(d.name.split('/').pop())).filter(a => a !== me);
  }
  to = to.filter((a, i) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(a) && to.indexOf(a) === i);
  if (!to.length) return out({ why: 'empty' });
  const size = 49, one = to.length === 1, groups = one ? 0 : Math.ceil(to.length / size);
  if (MailApp.getRemainingDailyQuota() < to.length + groups) return out({ why: 'limit' });
  sent.setProperty(q.post, new Date().toISOString());
  const link = kind === 'board' ? 'https://swearsdusd.org/alumni/' : SITE, where = kind === 'board' ? 'on the SWEAR alumni page' : 'in your SWEAR portal';
  const title = 'You Have an Update ' + (kind === 'board' ? 'on the SWEAR Alumni Page' : 'in Your SWEAR Portal');
  const tip = 'Sign in with the Google account for this email address.';
  for (let i = 0; i < to.length; i += size) {
    MailApp.sendEmail({
      to: one ? to[0] : 'swear.sdusd@gmail.com', bcc: one ? '' : to.slice(i, i + size).join(','), name: 'SWEAR Committee', subject: title,
      body: 'Hi,\n\nYou have an update ' + where + '. ' + about + '\n\nSee it here: ' + link + '\n\n' + tip + '\n\nQuestions? Just reply to this email.',
      htmlBody: '<div style="max-width:560px;margin:0 auto;font-family:Helvetica,Arial,sans-serif;color:#0b0b10"><div style="background:#014fa0;color:#ffffff;padding:32px 28px;border-radius:24px 24px 0 0;font-size:28px;line-height:1.15;font-weight:bold">' + title + '</div><div style="background:#ffffff;border:1px solid #dddddd;border-top:0;border-radius:0 0 24px 24px;padding:28px;font-size:17px;line-height:1.5"><p style="margin:0 0 24px">' + about + '</p><a href="' + link + '" style="display:inline-block;background:#f9b73a;color:#0b0b10;text-decoration:none;font-weight:bold;padding:15px 26px;border-radius:99px">See My Update</a><p style="margin:28px 0 0;font-size:14px;color:#555555">' + tip + ' Questions? Just reply to this email.</p></div></div>'
    });
  }
  return out({ ok: true, count: to.length });
}

function read(path, token) {
  const r = UrlFetchApp.fetch(DB + path, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  return r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : null;
}

function page(title, text, by, mine) {
  const s = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return '<div style="max-width:560px;margin:0 auto;font-family:Helvetica,Arial,sans-serif;color:#0b0b10">' +
    '<div style="background:#014fa0;color:#ffffff;padding:32px 28px;border-radius:24px 24px 0 0;font-size:28px;line-height:1.15;font-weight:bold">' + s(title) + '</div>' +
    '<div style="background:#ffffff;border:1px solid #dddddd;border-top:0;border-radius:0 0 24px 24px;padding:28px;font-size:17px;line-height:1.5">' +
    '<div>' + s(text).replace(/\n/g, '<br>') + '</div><p style="margin:20px 0 28px"><b>' + s(by) + '</b></p>' +
    '<a href="' + SITE + '" style="display:inline-block;background:#f9b73a;color:#0b0b10;text-decoration:none;font-weight:bold;padding:15px 26px;border-radius:99px">See More in the Portal</a>' +
    '<p style="margin:28px 0 0;font-size:14px;color:#555555">' + (mine ? 'This message was sent to you, not to the whole committee.' : 'You’re getting this because you’re on the SWEAR rep list. Please keep it inside the committee.') + '</p></div></div>';
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
