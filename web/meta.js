// The static head text of index.html. scripts/build-meta.mjs writes it,
// test/web.test.mjs checks index.html matches it.
export function headMeta() {
  return {
    title: 'What’s your Employee Equivalent Headcount?',
    description: 'Employee Equivalent Headcount (EEH) is your people plus the full time people your AI agents add up to, by department, from your own Claude Code, Codex and git history. Runs on your machine.',
    author: '',
    ogTitle: 'Employee Equivalent Headcount',
    ogDescription: 'Your people plus the full time people your agents add up to. By company and by country. An open method.',
    noscript: 'The calculator needs JavaScript to count in your browser. Nothing is sent anywhere. The method pages work without it.',
    noscriptLinks: [['../docs/METHOD.md', 'The company method'], ['../countries/method.html', 'The country method']]
  };
}
export default headMeta;
