/* Made-up people and details for the practice copy. Never put real ones in here. */
export const people = [['clubber@example.com', 'Cam, who leads a club but isn’t on SWEAR'], ['clubmate@example.com', 'Mia, a club member'], ['chair@example.com', 'Casey, a co-chair'], ['leader@example.com', 'Lena, on leadership'], ['helper@example.com', 'Sam, leadership who helps with attendance'], ['rep1@example.com', 'Rep One, who owes a check-in'], ['rep2@example.com', 'Rep Two, who is eligible'], ['rep3@example.com', 'Rep Three, a rep'], ['swear.sdusd@gmail.com', 'The SWEAR account'], ['newstudent@example.com', 'A new applicant'], ['alum@example.com', 'An alum']];
export const seed = () => {
  const ts = h => ({ts: Date.now() + h * 36e5}), iso = h => new Date(Date.now() + h * 36e5).toISOString();
  const S = {
    'members/chair@example.com': {name: 'Casey Chair', school: 'Morse High School', leader: true, reviewer: true},
    'members/advisor@example.com': {name: 'Ms. Advisor', leader: true, reviewer: true},
    'members/leader@example.com': {name: 'Lena Leader', school: 'Lincoln High School', leader: true},
    'members/helper@example.com': {name: 'Sam Helper', school: 'Hoover High School', leader: true, can: {check: 2}},
    'portal/meet': {zoom: 'https://example.com/zoom', dates: [{start: iso(50), end: iso(51), zoom: true, note: ''}, {start: iso(400), end: iso(402), zoom: false, note: 'The Library'}]},
    'portal/links': {links: [{title: 'Constitution', url: 'https://example.com/a'}, {title: 'Club Slides', url: 'https://example.com/b'}]},
    'portal/guide': {asks: ['Come to meetings.', 'Keep your camera on.'], people: [{name: 'Sam', role: 'Attendance'}], teams: [{name: 'Clubs', what: 'Helps school clubs.', leads: 'Lena'}, {name: 'Events', what: 'Plans events.', leads: 'Rep One'}]},
    'posts/p1': {title: 'Welcome', body: 'This is a practice announcement.', by: 'Casey Chair', at: ts(-5)},
    'asks/a1': {from: 'rep1@example.com', name: 'Rep One', topic: 'An Idea', body: 'Could we do a movie night?', at: ts(-3)},
    'attendance/rep1@example.com': {name: 'Rep One', un: 3, uk: [3, 0], ex: 1, ek: [1, 0]}, 'attendance/rep2@example.com': {name: 'Rep Two', un: 3, uk: [2, 1], ex: 0, ek: [0, 0], ok: true},
    'checkins/rep2@example.com': {why: 'I had practice.', how: 'My season is over now.', meet: 'Mondays', fix: '', at: ts(-20)},
    'site/apply': {open: true, until: ts(500)},
    'applications/applicant@example.com': {name: 'Ari Applicant', school: 'Morse High School', grad: '2029', phone: '555-0100', gender: [], pronouns: [], ethnicity: [], involved: 'A club.', change: 'More counselors.', challenge: 'Time.', time: 'Yes.', why: 'I care.', agree: ['1', '2', '3'], more: '', status: 'sent', email: 'applicant@example.com', at: ts(-9)},
    'visits/member:rep1@example.com': {name: 'Rep One', at: ts(-6)},
    'alumni/alum@example.com': {name: 'Alex Alum', years: ['2021–22'], school: 'Hoover', city: 'Berkeley', state: 'California', college: 'UC Berkeley', work: '', story: 'Studying.', map: 'Show my name', message: 'Good luck!', email: 'alum@example.com', at: ts(-30)},
    ...Object.fromEntries([['Bea', 'San Diego', 'California', 'Show my name', 'Keep showing up for each other.'], ['Cy', 'San Diego', 'CA', 'Show my name', ''], ['Dee', 'Los Angeles', 'California', 'Show my name', 'I still think about our first wellness week. You’re doing something that matters.'], ['Eli', 'Brooklyn', 'New York', 'Show my name', 'Say yes to the weird ideas!'], ['Fay', 'Chicago', 'Illinois', 'Show me without my name', 'Signed, Fay'], ['Gus', 'London', 'England', 'Show my name', 'Hello from across the ocean.'], ['Hana', 'Tokyo', 'Japan', 'Show my name', 'Rest is part of the work.'], ['Ivy', 'Nowhereville', 'Oregon', 'Show my name', 'Good luck this year!'], ['Jo', 'Austin', 'Texas', 'Leave me off the map', 'Please keep me off.']].map(([n, city, state, map, message]) => [`alumni/${n.toLowerCase()}@example.com`, {name: n + ' Alum', years: ['2022–23'], school: 'Morse', city, state, college: '', work: '', story: 'Working.', map, message, email: n.toLowerCase() + '@example.com', at: ts(-40)}])),
    'alumpass/alum@example.com': {at: ts(-30)}, 'wall/w1': {from: 'u-x', name: 'Jo Alum', years: '2022–23', body: 'Hi everyone!', color: 1, at: ts(-10)}
  };
  ['One', 'Two', 'Three', 'Four', 'Five', 'Six'].forEach((n, i) => { S[`members/rep${i + 1}@example.com`] = {name: 'Rep ' + n, school: i % 2 ? 'Morse High School' : 'Lincoln High School'} });
  /* Made-up clubs */
  Object.assign(S, {'clubs/lincoln-high-school-wellness-club': {school: 'Lincoln High School', name: 'Lincoln SWEAR Club', about: 'We make lunch a little calmer.', meets: 'Tuesdays at lunch in Room 204', on: true},
    'clubs/hoover-high-school-mind-matters': {school: 'Hoover High School', name: 'Hoover SWEAR Club', about: '', meets: '', on: false},
    'clubpeople/clubber@example.com': {name: 'Cam Clubber', club: 'lincoln-high-school-wellness-club', lead: true, at: ts(-90)}, 'clubpeople/clubmate@example.com': {name: 'Mia Mate', club: 'lincoln-high-school-wellness-club', lead: false, at: ts(-80)}, 'clubpeople/rep3@example.com': {name: 'Rep Three', club: 'lincoln-high-school-wellness-club', lead: false, at: ts(-70)},
    'clubwork/w1': {club: 'lincoln-high-school-wellness-club', title: 'Finals Week Calm Room', about: 'Tea, music and coloring in the library during finals.', stage: 'Planning', date: '2027-01-20', link: '', by: 'Cam Clubber', from: 'clubber@example.com', at: ts(-40)},
    'clubsends/s1': {club: 'lincoln-high-school-wellness-club', kind: 'Question', body: 'Could SWEAR send someone to talk at our January meeting?', link: '', by: 'Cam Clubber', from: 'clubber@example.com', at: ts(-20)},
    'clubnews/n1': {to: 'all', title: 'January Is About Rest', body: 'This month’s slides are ready.', by: 'Casey Chair', from: 'chair@example.com', at: ts(-10)}, 'clubslides/m1': {to: 'all', month: '2027-01', title: 'Learning to Rest', link: 'https://example.com/slides', by: 'SWEAR', from: 'chair@example.com', at: ts(-10)},
    'clubasks/rep2@example.com': {name: 'Rep Two', school: 'Morse High School', club: 'Morse SWEAR Club', note: 'I’m the president this year.', at: ts(-2)}});
  /* Made-up Site Views */
  for (let n = 0; n < 24; n++) { const v = 14 + (n * 37) % 41 + (n < 2 ? 90 : 0), d = new Date(Date.now() - n * 864e5).toLocaleDateString('en-CA', {timeZone: 'America/Los_Angeles'}); S['views/' + d] = {main: v + 6, apply: Math.round(v / 3), alumni: n % 4, portal: 5 + n % 6, go: Math.round(v / 5), ig: Math.round(v * .55), google: Math.round(v * .1), direct: v - Math.round(v * .55) - Math.round(v * .1), phone: Math.round(v * .8), desk: v - Math.round(v * .8)} }
  return S;
};
