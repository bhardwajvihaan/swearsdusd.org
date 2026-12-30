/* Counts visits for Site Views in the portal. It only ever adds one to a total for the day: no names, no cookies, nothing about who someone is.
   The one thing it saves is today's date, in the visitor's own browser, so they aren't counted as a new visitor twice.
   It counts the page, never which part someone reads. Please keep Get Help out of here. */
(() => {
  const n = navigator, own = 'swearsdusd.org';
  if (location.hostname !== own || self !== top || n.webdriver || n.globalPrivacyControl || n.doNotTrack === '1' || /bot|crawl|spider|preview|headless|lighthouse/i.test(n.userAgent)) return;
  const nav = performance.getEntriesByType('navigation')[0]; if (nav && nav.type !== 'navigate') return;
  const page = {'': 'main', 'index.html': 'main', apply: 'apply', alumni: 'alumni', portal: 'portal', clubs: 'clubs'}[location.pathname.split('/')[1]]; if (!page) return;
  const go = () => {
    const day = new Date().toLocaleDateString('en-CA', {timeZone: 'America/Los_Angeles'}), add = [page];
    let from = ''; try { from = new URL(document.referrer).hostname } catch (e) {}
    if (page === 'apply' && from === own) add.push('go');
    let first = from !== own; try { first = localStorage.getItem('swearDay') !== day; localStorage.setItem('swearDay', day) } catch (e) {}
    if (first) add.push(/(^|\.)instagram\.com$/.test(from) || /Instagram/.test(n.userAgent) ? 'ig' : /^(www\.)?google\./.test(from) ? 'google' : !from || from === own ? 'direct' : 'other', /Mobi|Android|iPhone|iPad/.test(n.userAgent) || (/Mac/.test(n.userAgent) && n.maxTouchPoints > 1) ? 'phone' : 'desk');
    const db = 'projects/swear-portal/databases/(default)/documents';
    fetch('https://firestore.googleapis.com/v1/' + db + ':commit', {method: 'POST', keepalive: true, headers: {'Content-Type': 'application/json'}, body: JSON.stringify({writes: [{transform: {document: db + '/views/' + day, fieldTransforms: add.map(f => ({fieldPath: f, increment: {integerValue: '1'}}))}}]})}).catch(() => {});
  };
  if (document.hidden) document.addEventListener('visibilitychange', go, {once: true}); else go();
})();
