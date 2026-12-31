// Employee Equivalent Headcount
// Every path from the page to a file outside web/. scripts/build-docs.mjs swaps this one file when it builds the
// single folder version, so no other module carries a "../" path.
export const PATHS = {
  params: '../core/params.json',
  baselines: '../core/baselines.json',
  referenceOrg: '../core/reference-org.json',
  schema: '../schema/profile.schema.json',
  // the maintainer's own scan (schema/examples/david-real.json) is not published in this repository. Set true where the file is served.
  founderScan: false,
  example: src => '../' + src,
  methodCompanies: '../docs/METHOD.md',
  methodChart: '../docs/METHOD-companies.md#well-known-companies',
  privacy: '../docs/PRIVACY.md',
  countriesData: '../countries/data/countries-eeh.public.js',
  countriesMethod: '../countries/method.html',
  countryCard: iso3 => '../countries/country/' + iso3 + '.html',
  countryCards: '../countries/country/index.html',
  quadrant: '../countries/png/winner/quadrant-1200x1500.png',
  slope: '../countries/png/winner/slope-1200x1500.png'
};
export default PATHS;
