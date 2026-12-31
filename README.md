# Rachit Kaura

Technical Program Manager | IT Project Manager. Mississauga, Ontario.

[Play the portfolio](https://rachitkaura.github.io) | [Read the résumé](https://rachitkaura.github.io/#resume) | [LinkedIn](https://linkedin.com/in/rachit-kaura) | [Email](mailto:rkaura94@gmail.com)

Technical program and delivery leader with 7+ years in enterprise IT, spanning software
development, systems integration, release engineering and automation.

## Program delivery

Project Leader (Acting), Canada Revenue Agency, September 2023 to present.

- **Program Automation:** lead planning and delivery for a $50M+ national program across
  nearly 30 teams, with a multi-year roadmap for eight subprojects.
- **Program Modernization:** took over mid release, delivered two releases on
  schedule and closed the program under budget. Led 50+ contributors across 14+
  applications, with teams resolving 170+ defects before user acceptance testing.

## Independent projects

| Project | What it is | Explore |
| --- | --- | --- |
| Multi-agent personal AI system | An orchestrator and three specialist agents with scoped tools, and a 30-case evaluation suite for routing, task completion and failure modes | [Code](https://github.com/rachitkaura/multi-agent-system) |
| Align hiring platform | A React and TypeScript pilot for mutual matching, messaging and interview scheduling, on Cloudflare Workers, D1 and R2 | [Demo](https://align-career-match-rk.rkaura94.chatgpt.site/demo) and [code](projects/align/README.md) |

Align is an independent working pilot, with no adoption or revenue claims. The code in
`projects/align/` is a snapshot of hosted version 46, exported November 2, 2026. The live
app may be newer. See the [provenance record](projects/align/SOURCE_SNAPSHOT.json).

## The portfolio site

The site draws a program as a transit map, and each part of it can be played:

- **The map:** clear eight blockers in dependency order. The order changes every game, and some
  dependencies stay hidden until you find them.
- **Six career stops:** each has a small game built on one real result.
- **Two decisions:** the problem, the call, the tradeoff and the result.
- **The AI system:** route requests taken from the evaluation suite.
- **The match:** swipe on what a role needs, and the site drafts the email.

The full résumé is on the same page and prints to two pages. Every game works by touch,
mouse or keyboard, and respects reduced-motion settings.

| Path | Purpose |
| --- | --- |
| `index.html` | Page content |
| `assets/site.css`, `assets/site.js` | Design and games. No libraries and no build step |
| `assets/` | Typeface and project screenshots |
| `og-image.png` | Social sharing image |
| `projects/align/` | Align source, tests, migrations and documentation |

To preview locally, run `python3 -m http.server` and open `http://localhost:8000`.

The typeface is Overpass, with adjusted line metrics, used under the
[SIL Open Font License](assets/overpass-LICENSE.txt).
