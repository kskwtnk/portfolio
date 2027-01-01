import { getImage } from "astro:assets";
import type { CollectionEntry } from "astro:content";
import type { ImageMetadata } from "astro";
import { type MdastNode, markdownToMdast } from "satteri";
import { careerLabels } from "../labels/career";
import { thoughtLabels } from "../labels/thoughts";
import { workLabels } from "../labels/works";
import { formatDate, formatYearMonth } from "./date";
import { toMarkdownPath } from "./paths";
import type { TalkYear } from "./talks";

export interface LinkContext {
  /** Origin that every internal link is made absolute with */
  base: URL;
  /** Paths of the pages that have a Markdown version, such as "/about/" */
  pagePaths: ReadonlySet<string>;
}

interface Replacement {
  end: number;
  start: number;
  text: string;
}

const contentImages = import.meta.glob<ImageMetadata>(
  "/src/content/**/*.{avif,gif,jpeg,jpg,png,svg,webp}",
  { eager: true, import: "default" },
);

/** Brackets in a title would otherwise end the link text early. */
export function link(text: string, url: string): string {
  return `[${text.replace(/[\\[\]]/g, "\\$&")}](${url})`;
}

function blocks(...parts: (string | undefined)[]): string {
  return parts.filter(Boolean).join("\n\n");
}

function list<Item>(items: Item[], toText: (item: Item) => string): string {
  return items.map((item) => `- ${toText(item)}`).join("\n");
}

/** The absolute URL of the Markdown version of a page. */
export function toMarkdownUrl(pagePath: string, base: URL): string {
  return new URL(toMarkdownPath(pagePath), base).href;
}

// Full-size originals are several megabytes, so link to a WebP version
async function toImageUrl(image: ImageMetadata, base: URL): Promise<string> {
  const { src } = await getImage({ format: "webp", src: image });
  return new URL(src, base).href;
}

/**
 * Makes a link target usable without knowing where the file came from.
 * Pages point to their Markdown version when they have one.
 */
function resolveLink(
  url: string,
  pagePath: string,
  { base, pagePaths }: LinkContext,
): string {
  const target = new URL(url, new URL(pagePath, base));
  if (target.origin !== base.origin) {
    return url;
  }
  const path = target.pathname.replace(/\/?$/, "/");
  if (pagePaths.has(path)) {
    target.pathname = toMarkdownPath(path);
  }
  return target.href;
}

function findContentImage(
  url: string,
  filePath: string | undefined,
): ImageMetadata | undefined {
  if (!filePath || /^([a-z][a-z\d+.-]*:|[/#])/i.test(url)) {
    return undefined;
  }
  const { pathname } = new URL(url, `file:///${filePath}`);
  return contentImages[decodeURIComponent(pathname)];
}

/**
 * Rewrites link and image targets in the source text. Only the URLs change:
 * everything else is kept exactly as written.
 */
async function resolveLinks(
  entry: { body?: string; filePath?: string },
  pagePath: string,
  context: LinkContext,
): Promise<string> {
  const source = entry.body ?? "";
  const replacements: Replacement[] = [];

  const visit = async (node: MdastNode) => {
    if (
      node.type === "link" ||
      node.type === "image" ||
      node.type === "definition"
    ) {
      const image = findContentImage(node.url, entry.filePath);
      const text = image
        ? await toImageUrl(image, context.base)
        : resolveLink(node.url, pagePath, context);
      if (node.type === "image" && !image && node.url.startsWith(".")) {
        throw new Error(`${entry.filePath}: image not found: ${node.url}`);
      }

      // Skip the link text, which can contain the same URL
      const lastChild = node.type === "link" ? node.children.at(-1) : undefined;
      const from =
        lastChild?.position?.end.offset ?? node.position?.start.offset ?? 0;
      const end = node.position?.end.offset ?? source.length;
      const separator = source.indexOf(
        node.type === "definition" ? "]:" : "](",
        from,
      );
      const start = source.indexOf(node.url, separator);
      if (separator >= 0 && start >= 0 && start + node.url.length <= end) {
        replacements.push({ end: start + node.url.length, start, text });
      } else if (!URL.canParse(node.url)) {
        // Bare URLs such as <https://example.com> end up here and are fine
        throw new Error(`${entry.filePath}: cannot rewrite link: ${node.url}`);
      }
    }
    if ("children" in node) {
      for (const child of node.children) {
        await visit(child);
      }
    }
  };
  await visit(markdownToMdast(source));

  return replacements
    .sort((a, b) => b.start - a.start)
    .reduce(
      (text, { end, start, text: url }) =>
        text.slice(0, start) + url + text.slice(end),
      source,
    )
    .trim();
}

export function pageToMarkdown(
  page: CollectionEntry<"pages">,
  pagePath: string,
  context: LinkContext,
): Promise<string> {
  return resolveLinks(page, pagePath, context);
}

function thoughtDates({ data }: CollectionEntry<"thoughts">): string {
  const dates = [`- ${thoughtLabels.published}: ${formatDate(data.date)}`];
  if (data.updatedDate) {
    dates.push(`- ${thoughtLabels.updated}: ${formatDate(data.updatedDate)}`);
  }
  return dates.join("\n");
}

export async function thoughtToMarkdown(
  thought: CollectionEntry<"thoughts">,
  pagePath: string,
  context: LinkContext,
): Promise<string> {
  return blocks(
    thoughtDates(thought),
    await resolveLinks(thought, pagePath, context),
  );
}

export function thoughtListToMarkdown(
  thoughts: { entry: CollectionEntry<"thoughts">; path: string }[],
  { base }: LinkContext,
): string {
  return blocks(
    ...thoughts.map(({ entry, path }) =>
      blocks(
        `## ${link(entry.data.title, toMarkdownUrl(path, base))}`,
        thoughtDates(entry),
        entry.data.excerpt,
      ),
    ),
  );
}

function workPeriod({ data }: CollectionEntry<"works">): string {
  const start = formatYearMonth(data.startDate);
  const end = data.endDate ? ` ${formatYearMonth(data.endDate)}` : "";
  return `- ${workLabels.period}: ${start} –${end}`;
}

export async function workToMarkdown(
  work: CollectionEntry<"works">,
  pagePath: string,
  context: LinkContext,
): Promise<string> {
  const { cover, excerpt, keywords } = work.data;
  const details = [workPeriod(work)];
  if (keywords.length > 0) {
    details.push(`- ${workLabels.keywords}: ${keywords.join("、")}`);
  }
  return blocks(
    excerpt,
    details.join("\n"),
    cover && `![](${await toImageUrl(cover, context.base)})`,
    await resolveLinks(work, pagePath, context),
  );
}

export function workListToMarkdown(
  works: { entry: CollectionEntry<"works">; path: string }[],
  { base }: LinkContext,
): string {
  return blocks(
    ...works.map(({ entry, path }) =>
      blocks(
        `## ${link(entry.data.title, toMarkdownUrl(path, base))}`,
        workPeriod(entry),
        entry.data.excerpt,
      ),
    ),
  );
}

export function careerToMarkdown(
  { affiliations, history, skills }: CollectionEntry<"career">["data"],
  talkYears: TalkYear[],
): string {
  const { affiliationKinds } = careerLabels;
  return blocks(
    `## ${careerLabels.affiliations}`,
    list(affiliations, ({ company, kind, role, url }) =>
      [`${affiliationKinds[kind]}:`, url ? link(company, url) : company, role]
        .filter(Boolean)
        .join(" "),
    ),
    `## ${careerLabels.history}`,
    list(
      history,
      ({ date, event }) => `${formatYearMonth(new Date(date))}: ${event}`,
    ),
    `## ${careerLabels.skills}`,
    ...skills.map(({ category, items }) =>
      blocks(
        `### ${category}`,
        list(items, (item) => item),
      ),
    ),
    `## ${careerLabels.talks}`,
    ...talkYears.map(({ talks, year }) =>
      blocks(
        `### ${year}年`,
        list(
          talks,
          ({ date, id, url }) =>
            `${formatDate(date)}: ${url ? link(id, url) : id}`,
        ),
      ),
    ),
  );
}
