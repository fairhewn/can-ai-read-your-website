#!/usr/bin/env node
// can-ai-read · the command line for readcheck.mjs. Reads a site's home page the way ChatGPT's, Claude's and Perplexity's
// crawlers do (no JavaScript), then prints the 11 checks the free web tool at fairhewn.com shows.
// Usage: can-ai-read <website> [--json]    e.g. npx github:fairhewn/can-ai-read-your-website example.com
import { readSite, grade, BOTS } from './readcheck.mjs';

const LABELS = {
  words: { pass: ['ChatGPT can read your home page', '{words} words reach it without JavaScript.'], warn: ['ChatGPT reads only part of your home page', '{words} words reach it without JavaScript: thin for a home page.'], fail: ['ChatGPT sees an almost empty page', '{words} words reach it. The rest is drawn by JavaScript, which AI crawlers don’t run.'] },
  crawlers: { pass: ['AI crawlers are allowed', 'robots.txt lets ChatGPT, Claude and Perplexity in.'], warn: ['Some AI crawlers are kept out', 'robots.txt shuts out {bots}.'], fail: ['ChatGPT’s search crawler is blocked', 'robots.txt shuts out OAI-SearchBot, so ChatGPT search can’t read the site.'] },
  index: { pass: ['Open to search engines', 'Nothing on the page asks search engines to stay away.'], fail: ['Hidden from search engines', 'The page carries a “noindex”, which asks search engines to leave it out.'] },
  https: { pass: ['Secure (HTTPS)', 'The site loads securely, and the plain address forwards to it.'], warn: ['HTTPS, with a gap', 'The secure address works, but plain http doesn’t forward to it.'], fail: ['Not secure', 'No working HTTPS, so browsers mark the site “Not secure”.'] },
  title: { pass: ['A title and a description', 'Search results and AI answers have your own words to show.'], warn: ['Half a summary', 'The page has a title or a description, not both.'], fail: ['No title or description', 'Search results and AI answers have nothing written by you to show.'] },
  arabic: { pass: ['Arabic on the page', 'The home page speaks Arabic as well.'], warn: ['Arabic, one click away', 'There’s an Arabic version, just not on this page.'], fail: ['No Arabic found', 'No Arabic version a crawler can find (matters for the UAE and the Gulf).'] },
  whatsapp: { pass: ['WhatsApp, in the page itself', 'A WhatsApp link sits in the HTML, where every reader finds it.'], fail: ['No WhatsApp link AI can see', 'If there is a WhatsApp button, a script adds it after load, and crawlers never see it.'] },
  phone: { pass: ['A number people can tap', 'A tel: link opens the dialler.'], fail: ['No tappable phone number', 'There’s no tel: link in the page.'] },
  maps: { pass: ['Linked to Google Maps', 'The page links to a Google profile or a map.'], fail: ['No link to a Google profile', 'Nothing ties this site to its listing on Google Maps.'] },
  schema: { pass: ['The business, described in code', 'Structured data tells Google and AI what the business is.'], warn: ['Some structured data', 'There is structured data, but none that describes the business.'], fail: ['No structured data', 'Nothing in the code tells Google and AI what the business is, or where.'] },
  phonefit: { pass: ['Set up for phones', 'The page declares a mobile viewport.'], fail: ['Not set up for phones', 'No mobile viewport, so phones show the page shrunk.'] },
};
const VERDICT = { readable: 'AI assistants can read this site.', partly: 'AI assistants read only part of this site.', unreadable: 'AI assistants see an almost empty page.', blocked: 'This site is closed to AI search.' };
const ERRORS = { empty: 'Give a website address.', invalid: 'That doesn’t look like a public website address.', unreachable: 'The site didn’t answer.', refused: 'The site refused the request (it may block automated readers, as it would block a crawler).', status: 'The site answered with an error.', 'not-html': 'That address isn’t a web page.' };

const args = process.argv.slice(2);
const json = args.includes('--json');
const site = args.find((a) => !a.startsWith('--'));
if (!site || args.includes('--help') || args.includes('-h')) {
  console.log('can-ai-read <website> [--json]\n\nReads a home page the way ChatGPT, Claude and Perplexity do (no JavaScript) and prints 11 checks.\nThe web version: https://fairhewn.com/tools/can-chatgpt-read-your-website/');
  process.exit(site ? 0 : 2);
}

const r = await readSite(site);
if (json) { console.log(JSON.stringify({ ...r, grade: grade(r) }, null, 2)); process.exit(r.ok ? 0 : 1); }
if (!r.ok) { console.error(`${r.host ?? site}: ${ERRORS[r.error] ?? r.error}${r.status ? ` (HTTP ${r.status})` : ''}`); process.exit(1); }

const g = grade(r);
const mark = { pass: '✓', warn: '~', fail: '✗' };
const blocked = BOTS.filter((b) => r.bots[b] === false).join(', ');
const fill = (s) => s.replace('{words}', String(r.words)).replace('{bots}', blocked || 'some crawlers');
console.log(`\n${r.host} · ${VERDICT[r.verdict]}  (${g.score} of ${g.of} checks pass · ${r.ms} ms)\n`);
for (const [key, state] of g.checks) {
  let [title, line] = LABELS[key][state] ?? LABELS[key].fail;
  // a short page that isn't a JavaScript shell is just thin: say so instead of blaming scripts
  if (key === 'words' && state === 'fail' && !r.shell) line = 'Only {words} words in the HTML: too few for an AI assistant to describe the business.';
  console.log(`  ${mark[state]} ${title}\n      ${fill(line)}`);
}
console.log(`\n  robots.txt: ${BOTS.map((b) => `${b} ${r.bots[b] === false ? 'blocked' : 'allowed'}`).join(' · ')}`);
if (r.types?.length) console.log(`  structured data: ${r.types.join(', ')}`);
console.log('\n  The web version, in English and Arabic: https://fairhewn.com/tools/can-chatgpt-read-your-website/\n');
