# AGENTS.md

Personal site of Keisuke Watanuki, built with Astro and served from Cloudflare Workers. All website content is in Japanese. Every page is meant to be readable by both people (HTML) and AI (Markdown) from the same source.

## Language

- Always respond to the user in Japanese
- Keep code comments and commit messages in English

## Styling belongs to the site owner

Visual styling belongs to the site owner. Do not add utility classes, colors, fonts, spacing, layout or dark mode rules unless the owner asks for them. Deliver semantic, unstyled HTML.

When asked to style:

- Use Tailwind utilities by default (v4, `src/styles/global.css`)
- Write complex grids with `data-*` attributes and Astro scoped styles
- Write Markdown body typography as plain CSS in `src/styles/markdown.css`, scoped to `[data-markdown-body]`

## Commands

Package manager: `pnpm`

- `pnpm dev` - Start the dev server (localhost:4321), with the Worker running
- `pnpm build` - Build for Workers into `.cloudflare/output/v1/`. Uploads nothing and needs no login
- `pnpm preview` - Serve the built output in the Workers runtime. Run `pnpm build` first
- `pnpm typecheck` - Generate the Worker types and type-check
- `pnpm check` - Run all Biome checks (lint + format + assist)
- `pnpm check:fix` - Auto-fix all Biome issues

Always run `pnpm check`, `pnpm typecheck` and `pnpm build` after making changes.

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
| `src/content/career/career.json` | Affiliations, history and skills (not created yet) |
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

`src/worker.ts` runs before static assets. For page URLs it returns the `.md` file when `Accept` names `text/markdown`, otherwise HTML, both with `Vary: Accept`. Pages without a `.md` file fall back to HTML. Pass `hasMarkdown` to `BaseLayout` once a page has one.

## Gotchas

- Internal links must end with `/`. Without it, `pnpm dev` returns 404 and the built site redirects.
- The Astro Cloudflare adapter drops the Worker from fully static builds. `astro.config.mjs` therefore uses `output: "server"` and prerenders every route under `src/pages`. The Worker does not render Astro pages on demand.
- Biome skips Markdown files, because its formatter would change article text.
- pnpm blocks dependency build scripts. When a new dependency needs one, add it to `allowBuilds` in `pnpm-workspace.yaml` with an explicit `true` or `false`, otherwise `pnpm install` fails.
- Pull requests for the renewal go to the `renewal` branch, not `main`.
