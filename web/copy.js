// Employee Equivalent Headcount
// Every public UI string lives here so one sweep checks them all (test/copy.test.mjs).
// Other modules import COPY and may add their own section, for example COPY.gaps = {...}, inside their own file.

// Where the page lives. index.html carries the same absolute URLs (canonical, og:url, og:image, twitter:image) and
// test/web.test.mjs checks they start with SITE_URL. Change it here, then run `npm run meta` to rewrite index.html.
// Point it at your own host when you deploy elsewhere.
export const SITE_URL = 'https://docs.heyarnoux.com/eeh/';

export const BRAND = {
  name: 'Employee Equivalent Headcount',
  short: 'EEH',
  credit: 'Employee Equivalent Headcount',
  mark: 'EEH',
  repo: 'https://github.com/darnoux/employee-equivalent-headcount',
  method: 'https://github.com/darnoux/employee-equivalent-headcount/blob/main/docs/METHOD.md',
  privacy: 'https://github.com/darnoux/employee-equivalent-headcount/blob/main/docs/PRIVACY.md',
  cli: 'npx github:darnoux/employee-equivalent-headcount',
  // The one switch for the scanner. true shows the command, the file picker and the GitHub links.
  // false leaves only the form where rough numbers are typed in.
  cliPublic: true,
  skill: 'https://github.com/darnoux/employee-equivalent-headcount/tree/main/skill'
};

export const COPY = {
  brand: BRAND,
  // the toggle right under the masthead
  views: {
    label: 'Choose a view',
    companies: 'Companies',
    countries: 'Countries',
    note: 'Both views use the same unit. Please do not compare a company with a country.',
    titles: { companies: 'What’s your Employee Equivalent Headcount?', countries: 'Which country has the highest Employee Equivalent Headcount?' }
  },
  // the definition both views print. The hours come from core/params.json.
  define: {
    unit: hours => 'One AI employee is ' + hours + ' hours of accepted work a year, the average hours a worker puts in (OECD 2025).',
    eeh: 'EEH is people plus AI employees.'
  },
  hero: {
    title: 'What’s your Employee Equivalent Headcount?',
    // the first screen sets the title on two lines: the lead, then the name in pink with a hand drawn underline
    titleLead: 'What’s your',
    titleName: 'Employee Equivalent Headcount?',
    people: 'full time people',
    // the one quiet line over the org chart: whose work it is and the window it was measured on
    window: {
      demo: days => 'One founder’s example, measured on ' + days + ' days of work.',
      yours: days => 'Your scan, measured on ' + days + ' days of work.',
      shared: days => 'A shared scan, measured on ' + days + ' days of work.',
      manual: days => 'Typed in by hand, ' + days + ' days of work.',
      example: (days, label) => (label || 'An example') + ', ' + days + ' days of work.'
    },
    range: (band, conf) => 'Range ' + band + ', ' + conf + '.',
    rangeHint: 'How it is counted',
    lede: 'Your people plus the work your AI agents do, counted in full time people. 5 people whose agents do the work of 3 more have an EEH of 8.'
  },
  // first screen examples: team cubes next to a tower of Employee Equivalent Headcount
  examples: {
    title: 'Examples',
    real: 'Real scan',
    illustrative: 'Illustrative',
    team: 'Team',
    humans: n => n + (n === 1 ? ' person' : ' people'),
    eeh: 'Employee equivalent',
    line: (humans, eeh) => humans + ' → EEH ' + eeh,
    unit: u => '1 cube = ' + u.toLocaleString('en-US') + (u === 1 ? ' person' : ' people'),
    legendPeople: 'people',
    legendAgents: 'agents',
    // method 1.2.0: an example scanned without agent logs shows its output-only reading under the card
    unchecked: reading => 'No agent logs in this scan. Output-only reading ' + reading + ', unchecked.',
    noEeh: 'No EEH yet'
  },
  // the action box next to the example plus the form it opens
  diy: {
    title: 'Measure yours',
    sub: 'Run this in your terminal. It reads your logs on your machine and nothing leaves it.',
    team: 'People on your team',
    teamBad: 'Use a whole number, 1 or more.',
    copy: 'Copy',
    copied: 'Copied',
    copyFail: 'Select the line and copy it by hand.',
    upload: 'Open your result file',
    uploadNote: 'The scan needs Node 18 or newer and writes eeh-profile.json. Open that file here, or drop it on this box.',
    manual: 'Type rough numbers in',
    manualOnly: 'A few numbers per department are enough for a first estimate.',
    manualTitle: 'Type rough numbers in',
    moreTitle: 'More ways to run it',
    paste: 'Paste the result file',
    tipExclude: 'Leave a client out with --exclude name',
    tipAgent: 'Run it inside Claude Code or Codex',
    demo: 'Show the example again',
    perDept: 'Count per department'
  },
  // closed disclosures at the end of the companies view. Each one loads when it opens.
  more: {
    title: 'Go deeper',
    raise: ['Raise your number', 'What to try next, ranked by the empty desks in this scan.'],
    gaps: ['Empty desks', 'The roles where the scan saw no agent work.'],
    bench: ['Revenue per employee', 'A second reading of well-known companies.'],
    leaderboard: ['Leaderboard', 'Teams that sent in their count.'],
    how: ['How this number is counted', 'What it means, its limits, the sources and the method.']
  },
  demo: {
    label: 'Solo founder',
    note: 'Real scan of one founder’s own Claude Code and git history.',
    illustrative: 'An illustrative solo builder',
    illustrativeNote: 'An illustrative profile. Scan your own to replace it.',
    shared: 'Shared result',
    sharedNote: 'Opened from a share link. The link holds counts only.',
    yours: 'Your result',
    manual: 'Typed in by hand'
  },
  nav: {
    skip: 'Skip to the page',
    diy: 'Measure yours'
  },
  result: {
    hoursYear: 'hours of work in a year, the average for a worker',
    range: 'range',
    confidenceLabel: { high: 'high confidence', medium: 'medium confidence', low: 'low confidence', none: 'no confidence label' },
    confidenceCap: 'Version 1 caps confidence at medium until the estimates are checked against tracked human time and reviewed output.',
    agreement: 'estimator agreement',
    agreementLabel: { close: 'estimates within 2x', within_threshold: 'estimates within 5x', disagree: 'estimates more than 5x apart', single: 'one estimate only', none: 'no estimate' },
    humans: n => n === 1 ? '1 human' : n + ' humans',
    caveat: 'This is a quantity-based capacity estimate. It says how many full-time people the same volume of output would have needed. Check the work itself before you judge its quality. Replaced jobs are outside what it measures.',
    ceilingNote: (ceiling, timeOnly) => timeOnly != null
      ? 'Agent time alone gives ' + timeOnly + '. Output alone gives ' + ceiling + '. EEH stays near the time estimate.'
      : 'Upper reference ' + ceiling + '. The higher estimate in every department added up. The headline stays the blended figure.',
    tokens: 'Tokens are shown for context only. They stay out of the headcount.',
    sources: 'Sources behind this number',
    flagsTitle: 'Read this before you share',
    window: (days, from, to) => days + ' days' + (from && to ? ', ' + from + ' to ' + to : ''),
    // method 1.2.0: output with no scanned agent time stays outside the headline and the rankings
    noEeh: (reading, band) => 'No EEH yet. Output-only reading ' + reading + ', range ' + band + '.',
    noEehAsk: 'This scan has output but no agent time. Run a scan that includes your agent logs to get an EEH.',
    uncheckedLine: (reading, band) => 'Departments with output but no scanned agent time add an output-only reading of ' + reading + ', range ' + band + '. It stays unchecked, outside the headline and the rankings.',
    uncheckedTag: reading => 'output-only reading ' + reading + ', unchecked'
  },
  compare: {
    figure: 'FIGURE 3',
    title: 'One human next to your agents',
    colDept: 'Department',
    colVs: 'One human or your agents',
    unitPlural: u => /s$/.test(u) ? u : u.replace(/y$/, 'ie') + 's',
    intro: days => 'What one full-time person makes in ' + days + ' days at the baseline pace, next to what your agents made.',
    oneHuman: 'One human',
    yourAgents: 'Your agents',
    timeOnly: hrs => 'Counted from ' + hrs + ' agent active hours only.',
    // an output-only department: its number is the unchecked output reading, outside EEH
    uncheckedLabel: 'Unchecked output reading'
  },
  org: {
    figure: 'FIGURE 2',
    title: 'YOUR ORG CHART',
    heading: yours => (yours ? 'Your org chart, people and agents' : 'An example org chart, people and agents'),
    humansPlate: 'Humans',
    people: n => n === 1 ? '1 person' : n.toLocaleString('en-US') + ' people',
    acrossDepts: n => n + ' across departments',
    range: band => 'range ' + band,
    legendHuman: 'Human',
    legendAgent: 'Agent work we counted',
    legendSelf: 'Self reported agent work',
    legendGap: 'Empty desk',
    unit: u => u === 1 ? 'One cube = one full-time person' : 'One cube = ' + u.toLocaleString('en-US') + ' full-time people',
    handNote: 'the agents',
    gapNote: 'empty desks',
    aria: (eeh, band) => 'Isometric org chart. EEH ' + eeh + ', range ' + band + '. One floor plate per department.'
  },
  share: {
    png: 'Share my org chart',
    pngHint: 'PNG for LinkedIn, 1200 x 1500',
    wide: 'Wide card',
    wideHint: 'PNG for X, 1200 x 630',
    link: 'Copy share link',
    linkHint: 'Counts only. No names.',
    copied: 'Link copied',
    copyFail: 'Copy failed. Select the address bar and copy it.',
    fail: 'The image could not be drawn in this browser. Try Chrome or Firefox.',
    busy: 'Drawing',
    cardHeadline: (eeh, humans) => (humans === 1 ? 'One human' : humans + ' humans') + ' plus my agents add up to ' + eeh + ' full time people.',
    // the wide card prints the number and its label first, so its headline names only who did the work
    cardHeadlineWide: humans => (humans === 1 ? 'One human' : humans + ' humans') + ' plus my agents.',
    // no agent time scanned: the card shows the output-only reading and no EEH
    cardHeadlineNoEeh: (reading, band) => 'No EEH yet. Output-only reading ' + reading + ', range ' + band + '.',
    cardSubNoEeh: (manual, days) => 'Unchecked. ' + (manual ? 'The numbers I typed in hold' : 'My scan holds') + ' output with no agent time. Measured on ' + days + ' days of work.',
    cardSubShort: (band, conf, days) => 'Range ' + band + ', ' + conf + '. Measured on ' + days + ' days of work.',
    cardSub: (band, conf, manual, days) => 'Range ' + band + ', ' + conf + '. Measured on ' + days + ' days of work, from ' + (manual ? 'numbers I typed in.' : 'my own logs.'),
    // the card speaks in the first person (my agents, my logs), so its figure label drops the page's YOUR
    cardFigure: 'ORG CHART'
  },
  input: {
    pasteLabel: 'Paste eeh-profile.json',
    pastePlaceholder: '{ "schema": "eeh.profile/1", ... }',
    run: 'Count it',
    invalid: 'This file does not match eeh.profile/1.',
    badJson: 'This is not valid JSON.',
    edited: 'This file changed since the scanner sealed it. The number still computes, it just carries that note.',
    sealed: 'Checksum matches this file’s content. It catches accidental edits. It cannot show who made the file.',
    manualLead: 'Everything typed counts as self reported, shows hatched and stays out of rankings.',
    days: 'Days in the window',
    country: 'Country for yearly hours',
    countryDefault: 'OECD average (1,736 hours a year)',
    countryNote: 'OECD warns these hours suit trends within one country better than comparisons between countries. Pick one only to match your own working year.',
    humans: 'Humans',
    activeHours: 'Agent active hours',
    activeHoursHint: 'Output counts only where you enter agent hours.',
    artifacts: 'What the agents shipped',
    artifactLabel: (key, unit) => key.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()),
    perUnit: (lo, hi) => 'a human needs ' + lo + ' to ' + hi + ' h each'
  },
  how: {
    meaning: 'What the number means',
    title: 'How it works',
    points: [
      'Two estimates per department. Output is what the agents shipped times the hours a human needs per unit. Time is agent active hours times a speedup times the share of work that survives.',
      'A fixed rule blends the two into one figure, the geometric mean of the two. When they disagree by more than five times, EEH stays within 2.24 times the lower one and says so.',
      'Every constant is registered with a date. Public evidence is linked where it exists. The rest are labelled EEH assumptions. The band shows the slow human and the fast human.',
      'Humans count as themselves. Agent work turns into full-time equivalents for the same window.',
      'It all runs in your browser and on your machine. This page makes no requests to anyone else.'
    ],
    // method 1.1.0 disclosure, shown under the points. The founder figure without p is checked in test/core.test.mjs.
    focused: 'Hours on a task are divided by 1,389 focused hours a year, 80 percent of the 1,736 hours an average worker puts in. SPI Research (509 firms) puts billable time at 67.6 percent on average and 75 percent at target, on a 2,000 hour year. Against 1,736 worked hours that is 78 and 86 percent, so 80 sits between the two. Without this step the founder example would read 13.',
    focusedSource: 'SPI Research on billable utilization',
    focusedUrl: 'https://spiresearch.com/the-truth-about-billable-utilization/',
    versionNote: 'Version 1.1.0 was set after the author saw his 1.0.0 result. Both numbers stay on this page.',
    // method 1.2.0 disclosure, word for word as in docs/METHOD.md (checked in test/method-1-2.test.mjs)
    disclosure: 'EEH counts output only where agent time was scanned for it. Output with no scanned agent time is shown as an output-only reading, unchecked, outside the headline and the rankings. Removing agent time can only lower an EEH.',
    versionNote12: 'Version 1.2.0 was set after the author saw his 16 and a 190 scan of public repos with no agent logs. His number did not move.',
    method: 'Read the method',
    privacy: 'Read the privacy notes',
    code: 'See the code'
  },
  foot: {
    credit: 'Employee Equivalent Headcount is an open method.',
    license: 'MIT licence. Fonts under the SIL Open Font License.'
  },
  errors: {
    part: 'This part could not load.',
    load: 'The page could not load its data files. Serve it over http, opening the file directly will not work.'
  }
};

export default COPY;
