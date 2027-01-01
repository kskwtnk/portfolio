# kskwtnk.com

Personal site of Keisuke Watanuki, built with Astro 7 and Tailwind CSS v4 for Cloudflare Workers. All content is in Japanese.

## Commands

| Command          | Action                                                       |
| ---------------- | ------------------------------------------------------------ |
| `pnpm install`   | Installs dependencies                                        |
| `pnpm dev`       | Starts the dev server at `localhost:4321`                    |
| `pnpm build`     | Builds for Workers into `.cloudflare/output/v1/`             |
| `pnpm preview`   | Serves the built output locally in the Workers runtime       |
| `pnpm typecheck` | Generates the Worker types and checks types                 |
| `pnpm check`     | Runs Biome. `pnpm check:fix` applies the fixes               |
| `pnpm check:markdown` | Builds the site and checks the Markdown version of every page |

## Where to put styles

| Target               | File                                                                     |
| -------------------- | ------------------------------------------------------------------------ |
| Global styles, theme | `src/styles/global.css`                                                  |
| Shared layout        | `src/layouts/BaseLayout.astro`                                           |
| Header, footer       | `src/components/SiteHeader.astro`, `src/components/SiteFooter.astro`     |
| Navigation           | `src/components/SiteNavigation.astro`                                    |
| Article header       | `src/components/ArticleHeader.astro`                                     |
| Article body         | `src/styles/markdown.css`                                                |

## Content

Page text lives in `src/content`, `src/labels` and `src/site.ts`. Each page is served as HTML, or as Markdown when the request has `Accept: text/markdown`. Every page also has a `.md` URL, and `/llms.txt` and `/llms-full.txt` cover the whole site. See `AGENTS.md` for the structure.
