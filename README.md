# Can AI read your website?

See a website's home page the way **ChatGPT, Claude and Perplexity** see it: without running JavaScript. One command, eleven checks, no dependencies.

```bash
npx github:fairhewn/can-ai-read-your-website yourfirm.ae
```

```
fairhewn.com · AI assistants can read this site.  (11 of 11 checks pass · 1137 ms)

  ✓ ChatGPT can read your home page
      1865 words reach it without JavaScript.
  ✓ AI crawlers are allowed
      robots.txt lets ChatGPT, Claude and Perplexity in.
  ✓ Open to search engines
  ✓ Secure (HTTPS)
  ✓ A title and a description
  ✓ Arabic on the page
  ✓ WhatsApp, in the page itself
  ✓ A number people can tap
  ✓ Linked to Google Maps
  ✓ The business, described in code
  ✓ Set up for phones

  robots.txt: OAI-SearchBot allowed · GPTBot allowed · Claude-SearchBot allowed · Claude-User allowed · ClaudeBot allowed · PerplexityBot allowed
```

Prefer a browser? The same check runs free, in English and Arabic, at **[fairhewn.com/tools/can-chatgpt-read-your-website](https://fairhewn.com/tools/can-chatgpt-read-your-website/)**.

## Why this matters

AI assistants answer questions like "best interior design firm in Dubai" by searching the web and reading pages. Their crawlers fetch the HTML and **do not run JavaScript** ([Vercel, "The rise of the AI crawler"](https://vercel.com/blog/the-rise-of-the-ai-crawler)). A site whose words, phone number or WhatsApp button are added by a script after the page loads can look complete in a browser and empty to ChatGPT.

We ran this check on the **2,612 working websites of 5,499 interior design and fit-out firms in the UAE** (November 2026). 10.1% showed an AI crawler an almost empty page (under 80 words), 58.6% had no WhatsApp link a crawler could see, 86.8% had no Arabic a crawler could find, and only 8 passed all eleven checks. The full study, with its method and open data: [The state of UAE interior firm websites, 2026](https://fairhewn.com/research/uae-interior-websites-2026/).

## The eleven checks

| Check | What it reads |
|---|---|
| Words | How many words reach a reader that runs no JavaScript (250+ passes, under 80 fails) |
| AI crawlers | robots.txt for `OAI-SearchBot`, `GPTBot`, `Claude-SearchBot` and `Claude-User` (the crawlers behind Claude's answers), `ClaudeBot` and `PerplexityBot` |
| Index | a `noindex` in the robots meta tag or the `X-Robots-Tag` header |
| HTTPS | a working secure address, and plain `http://` forwarding to it |
| Title | a `<title>` and a meta description |
| Arabic | Arabic on the page, or an Arabic version a crawler can follow (hreflang, `/ar/`, `?lang=ar`, a link) |
| WhatsApp | a `wa.me` or WhatsApp link in the HTML itself |
| Phone | a `tel:` link |
| Maps | a link to a Google Business Profile or a map |
| Structured data | JSON-LD that describes the business (`Organization`, `LocalBusiness`, `ProfessionalService` …) |
| Phone layout | a mobile viewport |

The Arabic, WhatsApp and Maps checks exist because the tool was built for firms in the UAE and the Gulf, where clients search in Arabic and message on WhatsApp. Elsewhere, read them as advice, not failures.

## Options

```bash
npx github:fairhewn/can-ai-read-your-website example.com --json   # everything as JSON, for scripts
```

As a library (Node 18+, or any runtime with `fetch`):

```js
import { readSite, grade } from './readcheck.mjs';
const r = await readSite('example.com');
console.log(r.verdict, grade(r).score);   // 'readable' | 'partly' | 'unreadable' | 'blocked', 0–11
```

It reads only the home page, one request for robots.txt and one for the `http://` redirect, and identifies itself as `FairhewnCheck/1.0`. It never runs the page's scripts and keeps nothing.

## Who made this

**[Fairhewn Web Design](https://fairhewn.com/fairhewn/)** (Fairhewn, spelled F-A-I-R-H-E-W-N; not Fairhaven) is a web design and business systems studio in Dubai, UAE. It builds websites in English and Arabic for interior design, fit-out and joinery firms, sets them up for Google and AI search, runs ads and social media, and builds [business systems](https://fairhewn.com/services/business-systems/) such as CRMs, booking and dashboards. Every Fairhewn site passes this check, and [the rest of its standards](https://fairhewn.com/standards/), before launch.

Questions or a check that reads something wrong: open an issue, or write to shalaby@fairhewn.com.

MIT licence.
