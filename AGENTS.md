# AGENTS.md

Personal site of Keisuke Watanuki, built with Astro and served from Cloudflare Workers. All website content is in Japanese. Every page is meant to be readable by both people (HTML) and AI (Markdown) from the same source.

## Language

- Always respond to the user in Japanese
- Keep code comments and commit messages in English

## Styling belongs to the site owner

Visual styling belongs to the site owner. Do not add utility classes, colors, fonts, spacing, layout or dark mode rules unless the owner asks for them. Build new pages from the components below as they are. Where none fits, deliver semantic, unstyled HTML.

When asked to style:

- Use Tailwind utilities by default (v4, `src/styles/global.css`)
- Use the color tokens named by role in `global.css`, such as `text-foreground-muted` or `border-line`, never palette colors. Dark mode follows the OS and only changes the values of these tokens
- Write grids that change with the screen width as `grid-template-areas` in Astro scoped styles, with `data-layout` on the grid and `data-area` on its items. Use `@variant sm` for breakpoints, after `@reference "../styles/global.css"`. Keep simple grids in utilities
- Write Markdown body typography as plain CSS in `src/styles/markdown.css`, scoped to `[data-markdown-body]`

Shared pieces:

- `Band.astro` - One section of a page. Draws the side lines, the full-width top line and the square handles. Draw no lines inside a section
- `cell` - Utility for the side padding of everything in a band. Put it on the items, not on the grid
- `--grid-template-columns-aside-main` - Widths of the two main columns. Shared, so the columns line up across components
- `ContentsLayout.astro` - Markdown body with a sticky table of contents on the left
- `Entry.astro` - One item of a list page

The HTML pages do not show the `cover` of a work, by the owner's decision.

## Commands

Package manager: `pnpm`

- `pnpm dev` - Start the dev server (localhost:4321), with the Worker running
- `pnpm build` - Build for Workers into `.cloudflare/output/v1/`. Uploads nothing and needs no login
- `pnpm preview` - Serve the built output in the Workers runtime. Run `pnpm build` first
- `pnpm typecheck` - Generate the Worker types and type-check
- `pnpm check` - Run all Biome checks (lint + format + assist)
- `pnpm check:fix` - Auto-fix all Biome issues
- `pnpm check:markdown` - Build, start `pnpm preview` on a free port, and check the Markdown version of every page

Always run `pnpm check`, `pnpm typecheck` and `pnpm build` after making changes. Run `pnpm check:markdown` as well when pages, links or anything behind the Markdown versions changed.

Do not run `cf deploy` or `cf auth login` unless the owner asks.

## Architecture

### Content

Page text lives in `src/content`, `src/labels` or `src/site.ts`, never in page components. Schemas are in `src/content.config.ts`.

| Path | Contents |
| --- | --- |
| `src/content/pages/*.md` | Title, description and body of each top-level page |
| `src/content/thoughts/` | Articles |
| `src/content/works/` | Works |
| `src/content/talks/*.json` | Talks, one file per year |
| `src/content/career/career.json` | Affiliations, history and skills |
| `src/content/about/` | Text of the old site, not loaded by any collection. Several pages draw on it, so leave it untouched until #360, which removes it last |
| `src/labels/<section>.ts` | Labels for one section, such as 公開日. Shared by its HTML and Markdown |
| `src/site.ts` | Site name, external links, navigation. Site-wide text only; labels for one section go in `src/labels` |

Do not rewrite the text of existing articles.

### Adding a top-level page

1. Add `src/content/pages/<id>.md` with `title` and `description`. `<id>` must match the entry in `navigation` in `src/site.ts`.
2. That is enough for a page that is only Markdown: `src/pages/[...page].astro` renders it, and the navigation turns its label into a link.
3. A page that needs more, such as a list, also gets its own route, for example `src/pages/thoughts/index.astro`. It takes priority over `[...page].astro`.

Navigation items without a file in `src/content/pages` render as `<a>` without `href`, so unbuilt pages never become broken links.

### Markdown versions

The Markdown version of a page is its URL with the trailing slash replaced by `.md`: `/thoughts/<id>/` is `/thoughts/<id>.md`, and `/` is `/index.md`. Use `toMarkdownPath()` in `src/lib/paths.ts`.

`getDocuments()` in `src/lib/documents.ts` lists every page that has a Markdown version. These are all built from it:

| URL | Route | Contents |
| --- | --- | --- |
| `*.md` | `src/pages/[...path].md.ts` | One page |
| `/llms.txt` | `src/pages/llms.txt.ts` | Links to every `.md` file, in the [llms.txt](https://llmstxt.org/) format |
| `/llms-full.txt` | `src/pages/llms-full.txt.ts` | The full text of every page |

- A new file in `src/content/pages`, `thoughts` or `works` appears in all three without code changes.
- When a page shows more than the text of its file in `src/content/pages`, such as a list, add that part to `additions` in `getDocuments()`. Keep its order and labels the same as in the HTML. `src/lib/markdown.ts` does the formatting.
- A new collection with its own pages needs to be added to `getDocuments()`.
- Every route that renders a page passes `hasMarkdown` to `BaseLayout`, which adds `<link rel="alternate" type="text/markdown">`.

Link and image URLs are rewritten on output, and the source text stays as it is. Internal links become absolute, because a reader may have only the file and no URL to resolve against. They point to the `.md` version of the page. Relative images such as `./cover.png` become absolute URLs of the WebP files in `/_astro/`. An image that does not exist fails the build. Raw HTML in an article is not rewritten, so use Markdown syntax for links and images.

`src/worker.ts` runs before static assets. For page URLs it returns the `.md` file when `Accept` names `text/markdown`, otherwise HTML, both with `Vary: Accept`. It never guesses from the user agent.

`scripts/check-markdown.mjs` finds the pages by itself, from the build and from `src/content`. It fails on a wrong response, a dead internal link, or a page missing from `llms.txt` or `llms-full.txt`. A link to a page in `navigation` that is not built yet is only a warning.

## Gotchas

- Internal links must end with `/`. Without it, `pnpm dev` returns 404 and the built site redirects.
- The Astro Cloudflare adapter drops the Worker from fully static builds. `astro.config.mjs` therefore uses `output: "server"` and prerenders every route under `src/pages`. The Worker does not render Astro pages on demand.
- In `pnpm dev`, images are transformed on request at `/_image/`, a route of Astro itself. `src/worker.ts` passes that path to Astro's handler in dev only. The build writes images to `/_astro/`.
- Biome skips Markdown files, because its formatter would change article text.
- pnpm blocks dependency build scripts. When a new dependency needs one, add it to `allowBuilds` in `pnpm-workspace.yaml` with an explicit `true` or `false`, otherwise `pnpm install` fails.
- Pull requests for the renewal go to the `renewal` branch, not `main`.
