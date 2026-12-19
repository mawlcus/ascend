// Ralston Valley HS / Jeffco Public Schools calendar data, researched 2026-12-18.
// status: verified = read on an official district/RVHS page or PDF; likely = pattern/secondary; user = entered by you.
export const SOURCES = {
  D26: { label: 'Jeffco District Family Calendar 2026-27 (dated 5/22/26)', url: 'https://www.jeffcopublicschools.org/fs/resource-manager/view/91311db1-8491-4cca-8464-a9bf419bf216' },
  D27: { label: 'Jeffco District Family Calendar 2027-28', url: 'https://www.jeffcopublicschools.org/fs/resource-manager/view/a2762bcc-293e-4417-b385-d5836a576b04' },
  RV: { label: 'RVHS calendar (school Google Calendar feed)', url: 'https://ralstonvalley.jeffcopublicschools.org/about/calendar' },
  BS: { label: 'RVHS bell schedule', url: 'https://ralstonvalley.jeffcopublicschools.org/student-life/bell-schedule' },
  CH: { label: 'CHSAA 2026-27 sport calendar', url: 'https://chsaanow.com/calendar/sport/2026-27' },
  AP: { label: 'College Board AP exam dates', url: 'https://apcentral.collegeboard.org/exam-administration-ordering-scores/exam-dates' },
};

export const YEARS = [
  { label: '2026-27', first: '2026-08-20', last: '2027-05-27', src: 'RV', status: 'verified', note: 'RVHS first day for all students (9th-grade orientation 8/19).' },
  { label: '2027-28', first: '2027-08-18', last: '2028-05-25', src: 'D27', status: 'verified', note: 'District dates. RVHS may start non-freshmen one day later, as in 2026-27 (unconfirmed).' },
];

// Ranges of student no-school days. kind: holiday | break | staff | summer | makeup
const N = (from, to, label, kind, src, extra = {}) => ({ from, to: to || from, label, kind, src, status: 'verified', ...extra });
export const NO_SCHOOL = [
  N('2026-09-07', null, 'Labor Day', 'holiday', 'D26'),
  N('2026-09-18', null, 'Staff development (no students)', 'staff', 'D26'),
  N('2026-10-12', '2026-10-13', 'Fall break', 'break', 'D26'),
  N('2026-11-23', '2026-11-27', 'Thanksgiving break', 'break', 'D26'),
  N('2026-12-18', null, 'Finals make-up day — by appointment only (no regular classes; break starts for most students)', 'break', 'RV'),
  N('2026-12-21', '2027-01-05', 'Winter break (1/4–1/5 staff days)', 'break', 'D26'),
  N('2027-01-18', null, 'MLK Day', 'holiday', 'D26'),
  N('2027-02-12', null, 'Staff development · possible snow make-up day', 'makeup', 'D26'),
  N('2027-02-15', null, "Presidents' Day", 'holiday', 'D26'),
  N('2027-03-22', '2027-03-26', 'Spring break', 'break', 'D26'),
  N('2027-03-29', null, 'Staff development · possible snow make-up day', 'makeup', 'D26'),
  N('2027-04-30', null, 'No school · possible snow make-up day', 'makeup', 'D26'),
  N('2027-05-28', '2027-08-17', 'Summer break', 'summer', 'D26'),
  N('2027-05-31', null, 'Memorial Day', 'holiday', 'D26'),
  // 2027-28
  N('2027-09-06', null, 'Labor Day', 'holiday', 'D27'),
  N('2027-09-17', null, 'Staff development (no students)', 'staff', 'D27'),
  N('2027-10-11', '2027-10-12', 'Fall break', 'break', 'D27'),
  N('2027-11-01', null, 'Staff development (no students)', 'staff', 'D27'),
  N('2027-11-22', '2027-11-26', 'Thanksgiving break', 'break', 'D27'),
  N('2027-12-20', '2028-01-04', 'Winter break', 'break', 'D27'),
  N('2028-01-17', null, 'MLK Day', 'holiday', 'D27'),
  N('2028-02-18', null, 'Staff development · possible snow make-up day', 'makeup', 'D27'),
  N('2028-02-21', null, "Presidents' Day", 'holiday', 'D27'),
  N('2028-03-20', '2028-03-24', 'Spring break', 'break', 'D27'),
  N('2028-03-27', null, 'Staff development · possible snow make-up day', 'makeup', 'D27'),
  N('2028-05-26', '2028-08-15', 'Summer break', 'summer', 'D27', { status: 'likely' }),
  N('2028-05-29', null, 'Memorial Day', 'holiday', 'D27'),
];

// School-related events that are still school days or are informational.
const E = (date, label, kind, src, status = 'verified', extra = {}) => ({ date, label, kind, src, status, ...extra });
export const SCHOOL_EVENTS = [
  E('2026-12-16', 'Semester 1 finals – Blue Day (1,3,5,7)', 'exam', 'RV'),
  E('2026-12-17', 'Semester 1 finals – White Day (2,4,6)', 'exam', 'RV'),
  E('2026-12-18', 'Finals make-up (by appointment)', 'exam', 'RV'),
  E('2027-01-06', 'Students return – Semester 2 begins', 'school', 'D26'),
  E('2027-02-18', 'Parent/teacher conferences 4–7pm', 'school', 'RV'),
  E('2027-04-13', 'SAT school day (11th grade attends)', 'exam', 'RV', 'verified', { important: true }),
  E('2027-04-14', 'PSAT – 9th/10th only (juniors: check with school)', 'school', 'RV'),
  E('2027-04-24', 'Prom (8pm)', 'social', 'RV'),
  E('2027-05-03', 'AP exam window week 1 (May 3–7)', 'exam', 'AP'),
  E('2027-05-10', 'AP exam window week 2 (May 10–14)', 'exam', 'AP'),
  E('2027-05-17', 'AP late testing (May 17–21)', 'exam', 'AP', 'likely'),
  E('2027-05-21', 'Class of 2027 graduation (seniors)', 'school', 'RV'),
  E('2027-05-26', 'Semester 2 finals – Blue Day', 'exam', 'RV'),
  E('2027-05-27', 'Semester 2 finals – White Day · 1pm dismissal · last day', 'exam', 'RV'),
  E('2027-08-18', 'First day of school 2027-28 (senior year)', 'school', 'D27'),
  // CHSAA basketball 2026-27
  E('2026-11-16', 'CHSAA basketball first practice', 'hoops', 'CH'),
  E('2026-11-30', 'CHSAA basketball first contest', 'hoops', 'CH'),
  E('2026-12-24', 'CHSAA no practice/competition (through 12/27; no games until 1/2)', 'hoops', 'CH'),
  E('2027-02-20', 'CHSAA 5A–6A regular season ends', 'hoops', 'CH'),
  E('2027-03-11', 'CHSAA state championships (Mar 11–13)', 'hoops', 'CH'),
];

// Family holidays: no training planned (optional light touch only).
export const HOLIDAYS = { '2026-12-24': 'Christmas Eve', '2026-12-25': 'Christmas Day', '2027-01-01': 'New Year\'s Day', '2027-07-04': 'Fourth of July' };

// Finals days (exam-week mode is suggested automatically in the 7 days before these).
export const FINALS = ['2026-12-16', '2026-12-17', '2027-05-26', '2027-05-27'];

// Bell schedules (RVHS bell schedule page, current as of 2026-12-18).
// Weekday rotation observed on the RVHS calendar: Mon Silver, Tue/Thu White, Wed/Fri Blue (likely; RVHS labels each day).
export const BELL = {
  silver: { name: 'Silver Day (all periods)', start: '08:15', end: '15:30', periods: [['P1', '08:15', '09:07'], ['P3', '09:12', '10:09'], ['P5', '10:14', '11:06'], ['P7', '11:11', '12:03'], ['P2 + lunch', '12:08', '13:35'], ['P4', '13:40', '14:33'], ['P6', '14:38', '15:30']] },
  white: { name: 'White Day (Access, 2, 4, 6)', start: '08:15', end: '15:30', periods: [['Access', '08:15', '09:50'], ['P2', '09:55', '11:35'], ['P4 + lunch', '11:40', '13:50'], ['P6', '13:55', '15:30']] },
  blue: { name: 'Blue Day (1, 3, 5, 7)', start: '08:15', end: '15:30', periods: [['P1', '08:15', '09:50'], ['P3', '09:55', '11:35'], ['P5 + lunch', '11:40', '13:50'], ['P7', '13:55', '15:30']] },
  delayed: { name: 'Delayed start', start: '10:15', end: '15:30', periods: [['Classes', '10:15', '15:30']] },
  earlyOut: { name: 'Finals / 1pm dismissal', start: '08:15', end: '13:00', periods: [['Finals', '08:15', '13:00']] },
};
export const ROTATION = { 1: 'silver', 2: 'white', 3: 'blue', 4: 'white', 5: 'blue' };
