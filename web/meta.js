// The static head text of index.html. scripts/build-meta.mjs writes it,
// test/web.test.mjs checks index.html matches it.
export function headMeta() {
  return {
    title: 'Employee Equivalent Headcount',
    description: 'Employee Equivalent Headcount (EEH). Count how many full time people your AI agents add up to, by department, from your own Claude Code, Codex and git history. Runs on your machine.',
    author: '',
    ogTitle: 'Employee Equivalent Headcount',
    ogDescription: 'How many full time people do your agents add up to? An open method.',
    noscript: 'Employee Equivalent Headcount needs JavaScript to compute in your browser. Nothing is sent anywhere.'
  };
}
export default headMeta;
