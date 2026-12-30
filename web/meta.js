// The static head text of index.html, in both states of BRAND.showAuthor. scripts/build-meta.mjs writes it,
// test/web.test.mjs checks index.html matches the current state.
export function headMeta(author) {
  return author ? {
    title: 'Employee Equivalent Headcount, by David Arnoux · heyarnoux.com',
    description: 'Employee Equivalent Headcount (EEH) by David Arnoux. Count how many people your AI agents add up to, by department, from your own Claude Code, Codex and git history. Runs on your machine.',
    author: 'David Arnoux',
    ogTitle: 'Employee Equivalent Headcount, by David Arnoux',
    ogDescription: 'How many people do your agents add up to? An open method by David Arnoux · heyarnoux.com',
    noscript: 'Employee Equivalent Headcount by David Arnoux · heyarnoux.com needs JavaScript to compute in your browser. Nothing is sent anywhere.'
  } : {
    title: 'Employee Equivalent Headcount',
    description: 'Employee Equivalent Headcount (EEH). Count how many full time people your AI agents add up to, by department, from your own Claude Code, Codex and git history. Runs on your machine.',
    author: '',
    ogTitle: 'Employee Equivalent Headcount',
    ogDescription: 'How many full time people do your agents add up to? An open method.',
    noscript: 'Employee Equivalent Headcount needs JavaScript to compute in your browser. Nothing is sent anywhere.'
  };
}
export default headMeta;
