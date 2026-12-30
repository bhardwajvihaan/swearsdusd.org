# Notes for Claude

The site and member portal for SWEAR, a student-led mental health committee in San Diego Unified. The person you're helping is probably a high school student who doesn't code. Explain things plainly, and ask before anything goes live.

**This repo is public.** Never commit real names from the portal, emails, attendance, applications, alumni answers, the Zoom link, backups or passwords. `npm run build` stops on emails and Zoom links, but don't rely on it.

## How it fits together

- **GitHub Pages** serves this repo's main branch at swearsdusd.org. Pushing to main puts it live in a minute or two. `CNAME` and `.nojekyll` must stay.
- **Firebase** (project `swear-portal`, free plan, owned by swear.sdusd@gmail.com) has sign-in (Google, or an email and password) and the Firestore database.
- **An Apps Script** in the SWEAR Google account, "SWEAR Portal Announcements," sends emails.

## Where things are

| Path | What it is |
| --- | --- |
| `index.html` | The whole main site: styles, page and scripts in one file. Edit it directly. |
| `img/`, `fonts/`, `swear-calendar.ics` | Used by the main site and the portal. |
| `portal/`, `apply/`, `alumni/`, `clubs/`, `globe/index.html`, `globe/globe.js` | **Built files. Don't edit them.** Change `source/` and run the build. |
| `source/portal/page.html` | The page and styles for all four portal pages. |
| `source/pages.mjs` | Turns that page into /portal/, /apply/, /alumni/ and /clubs/. |
| `source/portal/*.js` | The portal's code, below. |
| `source/firestore.rules` | Who can read and write what. This is the real security. |
| `source/email-script.gs` | A copy of the Apps Script. |
| `source/appsscript.json` | The Apps Script's settings, including what it's allowed to do in the SWEAR Gmail: send and read, never delete. |
| `source/email-banners.html`, `img/email/` | The pictures at the top of emails, and the page they're screenshotted from. Gmail won't show the Funnel font, so the big words are pictures. |
| `source/globe/` | The Alumni Globe at /globe/. `globe.js` is the page, `places.js` finds cities, and `make-data.mjs` made `globe/land.json` and `globe/places.txt`. |
| `source/practice/` | The pretend database and made-up people for testing. |

Portal code: `live.js` starts everything, signs people in and decides which sections show. `acc.js` has access levels and the People list. `set.js` has layout, custom sections and yearly wording. `note.js` has updates, their emails and the cards co-chairs send. `send.js` is the Send an Update form and the birthday message. `out.js` is Write an Email, for co-chairs only, with suggestions, committee and leadership groups, with an optional calendar invite. `mail.js` is the Inbox side of the portal, which shows the SWEAR Gmail. `ck.js` attendance check-ins. `ap.js` applications and activity. `al.js` the alumni form and board. `year.js` the new-year setup and backups. `ed.js` the website editor. `fun.js` birthdays and the meeting-day hand. `club.js` the Clubs section for leadership, and My Club, which is also the whole page at /clubs/. `tour.js` the first-time tour, which zooms in on real buttons. When you add an important button, add a step there. `tabs.js` the row of buttons at the top (Inbox, Attendance and so on). Anything without a button there shows on Home. `sv.js` Site Views. `ui.js` shared pieces. `door.js` is signing in with an email and password.

## Working on it

```
cd source
npm install
npm run practice   # the whole site at http://localhost:4321/portal/ with made-up people
npm test           # checks the database rules
npm run build      # rebuilds /portal/, /apply/ and /alumni/
```

The practice copy enforces the real `firestore.rules`, so if something is refused there, it will be refused live too. `DENY` in the browser console lists what was refused. Refresh after changing code. Try each kind of person, on a phone size (390 wide) and a computer.

For the main site, open `/` in the practice copy. No build is needed.

## Things that will trip you up

- **Rules and the email script don't go live from GitHub.** Paste `firestore.rules` into Firebase (Firestore Database, Rules, Publish). Paste `email-script.gs` into the Apps Script, then Deploy, Manage deployments, the pencil, New version, Deploy. Don't make a *new* deployment, because its address would change. If it ever does, update `MAIL` in `build.mjs`. If a change needs new rules, publish them before pushing code that depends on them.
- **Access levels live in two places** and have to match: `AREAS` and `usual()` in `acc.js`, and `usual()` and `can()` in `firestore.rules`. 0 is hidden, 1 is see, 2 is edit. `reviewer: true` on a member means co-chair access. `leader: true` means leadership.
- **Edits made with Edit Website are in the database, not here.** They're laid over `index.html` when the page loads (`site/live`). If you change words in `index.html` that someone already edited, their version may still show. Check with them first.
- **Class names and ids are short and shared** across `page.html`. Search before adding one, since clashes have caused bugs.
- `page.html` has fill-ins like `@SITE` and `@ENGINE`. `pages.mjs` swaps exact phrases for the apply and alumni pages, and the build stops if you change one of those phrases in only one place.
- **Email and password sign-in:** people set their password from an emailed link, never on our page, so only someone who can open that inbox can get in. Firebase sends those emails, up to 150 a day on the free plan. The SWEAR account only works with Google, because leadership can read its inbox. Keep it that way.
- **Email limit:** Gmail lets the script reach about 100 people a day. Everyone gets their own copy, so it can greet them by name. Automatic update emails never say what the news is, so nothing private is in them. A card from Send an Update includes the full message unless the co-chair picks Keep It Private.
- **How emails look:** announcements, updates and automatic emails use the colorful design, `party()` in the email script. Letters to people outside SWEAR and inbox replies use the plain, professional one, `letter()`. Top of the email picks the banner: the list is `PICS` in both `acc.js` and the email script, the pictures are in `img/email/`, and the allowed names are in `top()` in `firestore.rules`. All three have to match. Simple means no banner and the plain look.
- **Birthdays:** the database only lets people read their own, so the email script keeps its own list. The portal tells it when someone adds, changes or removes one. Its `birthdays` function runs each morning from a time trigger in Apps Script (the clock icon). If birthday emails stop, check that trigger first.
- **The Inbox** shows the SWEAR Gmail. Inbox is Gmail's Primary tab, and Other Mail is the rest of the inbox tabs. Co-chairs and leadership see everything and can reply. Someone switched to Partners Only in the People list sees conversations that started from Write an Email, remembered as `th:` script properties. The email script decides what to send by checking whether the person can read `gate/mail`, which never needs to exist. Sign-in codes and security alerts are left out on purpose, so no one can use them to get into the account. It needs Gmail permission from the SWEAR account. If the inbox says so, open the Apps Script, pick any function, press Run, and approve.
- **Alumni thank-yous** never send by themselves. Someone presses Send a Thank You on a response and can change the words first. They're saved in `thankyous`, and the email script reads them from there.
- **The Alumni Globe** fills itself in from alumni responses. Only people who can see those can open it. Nothing links to it yet, on purpose. It follows each person's map choice, and leaves out the message when someone doesn't want their name shown. Alumni were told their message goes to the committee, so ask them before showing messages to the public.
- **Clubs:** each school has one, always named like Lincoln SWEAR Club (`called()` in `club.js`). Each is in `clubs`, and the people in it are in `clubpeople`, one club each. `lead: true` means they have the keys: they can invite people, make leaders, and change the club's page. Reps ask for keys with a button on Home (`clubasks`), and leadership says yes in Clubs. Someone can be in a club without being on SWEAR. They can only see their own club, and only while it's turned on. The welcome email goes out once per person per club.
- **Site Views** counts visits to the five main pages with `count.js`, which adds one to a day's totals in `views`. It never records who someone is, and never counts anything about Get Help. Keep both true. It only runs on swearsdusd.org, so the practice copy doesn't count. To add something to count, add it to `count.js`, `sv.js` and `views` in `firestore.rules`.
- **People's answers** (check-ins, applications, alumni) should only be deleted by a button someone presses on purpose.

## How it should look and sound

Colors: blue `#014fa0`, yellow `#f9b73a`, green `#b2b636`, red `#e44729`, magenta `#b72b69`, pink `#f7c5c4`, black `#0b0b10`. The font is Funnel. Bold, flat color, rounded shapes like the fingers in the logo, real photos.

Write like a friendly student, not a company: short, warm and clear. Title Case for headings and buttons. Don't put crisis lines or medical advice anywhere new without asking. Keep surprises and jokes away from Get Help.
