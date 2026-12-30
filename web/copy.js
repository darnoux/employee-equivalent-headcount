// Employee Equivalent Headcount, by David Arnoux · heyarnoux.com
// Every public UI string lives here so one sweep checks them all (test/copy.test.mjs).
// Other modules import COPY and may add their own section, for example COPY.gaps = {...}, inside their own file.

// Where the page lives. index.html carries the same absolute URLs (canonical, og:url, og:image, twitter:image) and
// test/web.test.mjs checks they start with SITE_URL. Change it here, then run `npm run meta` to rewrite index.html.
// The page is served from docs.heyarnoux.com/eeh/, built by `npm run build:docs` (scripts/build-docs.mjs).
export const SITE_URL = 'https://docs.heyarnoux.com/eeh/';

export const BRAND = {
  name: 'Employee Equivalent Headcount',
  short: 'EEH',
  by: 'David Arnoux',
  site: 'heyarnoux.com',
  url: 'https://heyarnoux.com',
  // Author branding (name, heyarnoux.com, headshot) on the page, the footer and the share cards. One switch.
  // false: the page carries no author. true brings back the masthead byline, the kicker, the footer and the card footer.
  showAuthor: false,
  get credit() { return this.showAuthor ? 'Employee Equivalent Headcount by David Arnoux · heyarnoux.com' : 'Employee Equivalent Headcount'; },
  get mark() { return this.showAuthor ? 'EEH · heyarnoux.com' : 'EEH'; },
  bookUrl: 'https://heyarnoux.com/thegtmos',
  repo: 'https://github.com/darnoux/employee-equivalent-headcount',
  method: 'https://github.com/darnoux/employee-equivalent-headcount/blob/main/docs/METHOD.md',
  privacy: 'https://github.com/darnoux/employee-equivalent-headcount/blob/main/docs/PRIVACY.md',
  cli: 'npx github:darnoux/employee-equivalent-headcount',
  // The one switch for going public. false while the repository is private: step 1 opens the manual form, the file
  // drop step is hidden and the page carries no GitHub links. true brings back the 3 steps (scan, drop the file, result).
  cliPublic: false,
  skill: 'https://github.com/darnoux/employee-equivalent-headcount/tree/main/skill',
  methodLocal: '../docs/METHOD.md',
  privacyLocal: '../docs/PRIVACY.md'
};

export const COPY = {
  brand: BRAND,
  hero: {
    kicker: 'by David Arnoux · heyarnoux.com',
    title: 'What’s your Employee Equivalent Headcount?',
    // the first screen sets the title on two lines: the lead, then the name in pink with a hand drawn underline
    titleLead: 'What’s your',
    titleName: 'Employee Equivalent Headcount?',
    people: 'full time people',
    // the one quiet line over the org chart: whose work it is and the window it was measured on
    window: {
      demo: days => 'One founder’s example, measured on ' + days + ' days of work.',
      demoAuthor: days => 'David’s own scan, measured on ' + days + ' days of work.',
      yours: days => 'Your scan, measured on ' + days + ' days of work.',
      shared: days => 'A shared scan, measured on ' + days + ' days of work.',
      manual: days => 'Typed in by hand, ' + days + ' days of work.',
      example: (days, label) => (label || 'An example') + ', measured on ' + days + ' days of work.'
    },
    range: (band, conf) => 'Range ' + band + ', ' + conf + '.',
    rangeHint: 'How it is counted',
    // the call to action follows BRAND.cliPublic: run the scan once it is public, type rough numbers in until then
    get cta() { return BRAND.cliPublic ? 'Take the scan' : 'Estimate yours'; },
    get sub() { return BRAND.cliPublic ? 'Runs on your machine. Nothing leaves it.' : 'Type rough numbers in. The scanner opens soon.'; },
    lede: 'The people on your team plus the full time people your agents add up to.'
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
    noEeh: 'No EEH yet',
    // the ghost card next to a single example on the first screen
    ghostTag: 'Yours',
    ghostTitle: 'Your scan goes here',
    ghostBody: pub => (pub ? 'Run the scan on your machine' : 'Type rough numbers in') + ' and your own org chart lands here, next to this one.',
    ghostCta: 'Measure yours'
  },
  diy: {
    title: n => 'Measure yours in ' + n + ' steps',
    sub: 'Nothing leaves your machine.',
    step1: 'Run the scan in your terminal.',
    step1Note: 'Needs Node 18 or newer. It writes eeh-profile.json. Counts only.',
    step1Manual: 'Type rough numbers in.',
    step1ManualNote: 'A few numbers per department. The scanner opens to everyone soon.',
    copy: 'Copy',
    copied: 'Copied',
    copyFail: 'Select the line and copy it by hand.',
    step2: 'Drop eeh-profile.json here.',
    upload: 'Choose the file',
    drop: 'or drag it onto this box',
    paste: 'Paste it instead',
    get step3() { return BRAND.showAuthor ? 'Your number and org chart replace David’s. Share the card.' : 'Your number and org chart replace the example. Share the card.'; },
    tipHumans: 'Team of five? Add --humans 5',
    tipExclude: 'Leave a client out with --exclude name',
    tipAgent: 'Run it inside Claude Code or Codex',
    tipManual: 'No terminal? Type rough numbers in',
    manualTitle: 'Type rough numbers in',
    get demo() { return BRAND.showAuthor ? 'Show David’s example again' : 'Show the example again'; },
    perDept: 'Count per department'
  },
  demo: {
    get label() { return BRAND.showAuthor ? 'David Arnoux, 80 days' : 'Solo founder, 80 days'; },
    get note() { return BRAND.showAuthor ? 'Real scan of David Arnoux’s own Claude Code and git history.' : 'Real scan of one founder’s own Claude Code and git history.'; },
    shared: 'Shared result',
    sharedNote: 'Opened from a share link. The link holds counts only.',
    yours: 'Your result',
    manual: 'Typed in by hand'
  },
  nav: {
    skip: 'Skip to the result',
    diy: 'Measure yours'
  },
  result: {
    hoursYear: 'hours in a full-time year',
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
    pngHint: 'PNG, 1200 x 1500, for LinkedIn',
    wide: 'Wide card',
    wideHint: 'PNG, 1200 x 630, for X and link previews',
    link: 'Copy share link',
    linkHint: 'The link holds your counts only. No names, no paths.',
    copied: 'Link copied',
    copyFail: 'Copy failed. Select the address bar and copy it.',
    fail: 'The image could not be drawn in this browser. Try Chrome or Firefox.',
    busy: 'Drawing',
    saveRepost: 'save and repost',
    helpNetwork: 'to help your network',
    cardHeadline: (eeh, humans) => (humans === 1 ? 'One human' : humans + ' humans') + ' plus my agents add up to ' + eeh + ' full time people.',
    // the wide card prints the number and its label first, so its headline names only who did the work
    cardHeadlineWide: humans => (humans === 1 ? 'One human' : humans + ' humans') + ' plus my agents.',
    // no agent time scanned: the card shows the output-only reading and no EEH
    cardHeadlineNoEeh: (reading, band) => 'No EEH yet. Output-only reading ' + reading + ', range ' + band + '.',
    cardSubNoEeh: (manual, days) => 'Unchecked. ' + (manual ? 'The numbers I typed in hold' : 'My scan holds') + ' output with no agent time. Measured on ' + days + ' days of work.',
    cardSubShort: (band, conf, days) => 'Range ' + band + ', ' + conf + '. Measured on ' + days + ' days of work.',
    cardSub: (band, conf, manual, days) => 'Range ' + band + ', ' + conf + '. Measured on ' + days + ' days of work, from ' + (manual ? 'numbers I typed in.' : 'my own logs.'),
    // the card speaks in the first person (my agents, my logs), so its figure label drops the page's YOUR
    cardFigure: 'ORG CHART',
    cardMid: 'heyarnoux.com/eeh',
    // on a card made from someone else's scan, the footer credits the method so the headshot is not read as theirs
    cardMidOther: 'method by David Arnoux · heyarnoux.com/eeh'
  },
  input: {
    pasteLabel: 'Paste eeh-profile.json',
    pastePlaceholder: '{ "schema": "eeh.profile/1", ... }',
    run: 'Count it',
    invalid: 'This file does not match eeh.profile/1.',
    badJson: 'This is not valid JSON.',
    edited: 'This file changed since the scanner sealed it. The number still computes, it just carries that note.',
    sealed: 'Checksum matches this file’s content. It catches accidental edits. It cannot show who made the file.',
    manualLead: 'No scanner yet? Type rough numbers in. Everything typed counts as self reported, shows hatched and stays out of rankings.',
    days: 'Days in the window',
    country: 'Country for full-time hours',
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
    focused: 'Hours on a task are divided by 1,389 focused hours a year, 80 percent of the 1,736 hours a full-time person works. SPI Research (509 firms) puts billable time at 67.6 percent on average and 75 percent at target, on a 2,000 hour year. Against 1,736 worked hours that is 78 and 86 percent, so 80 sits between the two. Without this step the founder example would read 13.',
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
    name: 'David Arnoux',
    site: 'heyarnoux.com',
    credit: 'Employee Equivalent Headcount is an open method by David Arnoux.',
    creditAnon: 'Employee Equivalent Headcount is an open method.',
    book: 'More on running GTM with agents in The GTM OS book',
    license: 'MIT licence. Fonts under the SIL Open Font License.'
  },
  errors: {
    load: 'The page could not load its data files. Serve it over http, opening the file directly will not work.'
  }
};

export default COPY;
