import { getCollection, getEntry } from "astro:content";
import { markdownLabels } from "../labels/markdown";
import { navigation, site } from "../site";
import {
  careerToMarkdown,
  type LinkContext,
  link,
  pageToMarkdown,
  thoughtListToMarkdown,
  thoughtToMarkdown,
  toMarkdownUrl,
  workListToMarkdown,
  workToMarkdown,
} from "./markdown";
import { getTalkYears } from "./talks";
import { getThoughts } from "./thoughts";
import { getWorks } from "./works";

/** One page of the site in its Markdown version. */
interface SiteDocument {
  description: string;
  /** Everything below the title */
  getBody: (context: LinkContext) => Promise<string>;
  path: string;
  /** Id of the top-level page that lists this one, such as "thoughts" */
  section?: string;
  title: string;
}

async function getCareerBody(): Promise<string> {
  const career = await getEntry("career", "career");
  if (!career) {
    throw new Error("src/content/career/career.json is missing");
  }
  return careerToMarkdown(career.data, await getTalkYears());
}

function navigationIndex(id: string): number {
  const index = navigation.findIndex((item) => item.id === id);
  return index === -1 ? navigation.length : index;
}

/**
 * Every page that has a Markdown version, in reading order. The .md files,
 * llms.txt and llms-full.txt are all built from this list.
 */
export async function getDocuments(): Promise<SiteDocument[]> {
  const pages = await getCollection("pages", ({ id }) => id !== "404");
  const thoughts = (await getThoughts()).map((entry) => ({
    entry,
    path: `/thoughts/${entry.id}/`,
  }));
  const works = (await getWorks()).map((entry) => ({
    entry,
    path: `/works/${entry.id}/`,
  }));

  // What a page shows below the text of its file in src/content/pages
  const additions: Record<
    string,
    (context: LinkContext) => string | Promise<string>
  > = {
    career: getCareerBody,
    thoughts: (context) => thoughtListToMarkdown(thoughts, context),
    works: (context) => workListToMarkdown(works, context),
  };

  const documents: SiteDocument[] = [
    ...pages.map((page) => {
      const path = page.id === "index" ? "/" : `/${page.id}/`;
      return {
        description: page.data.description,
        getBody: async (context: LinkContext) =>
          [
            await pageToMarkdown(page, path, context),
            await additions[page.id]?.(context),
          ]
            .filter(Boolean)
            .join("\n\n"),
        path,
        title: page.data.title,
      };
    }),
    ...thoughts.map(({ entry, path }) => ({
      description: entry.data.excerpt,
      getBody: (context: LinkContext) =>
        thoughtToMarkdown(entry, path, context),
      path,
      section: "thoughts",
      title: entry.data.title,
    })),
    ...works.map(({ entry, path }) => ({
      description: entry.data.excerpt,
      getBody: (context: LinkContext) => workToMarkdown(entry, path, context),
      path,
      section: "works",
      title: entry.data.title,
    })),
  ];

  // Entries follow the page that lists them. The sort is stable.
  const order = ({ path, section }: SiteDocument) =>
    navigationIndex(section ?? (path.replaceAll("/", "") || "index"));
  return documents.sort((a, b) => order(a) - order(b));
}

/**
 * Links use the public URL, except in `pnpm dev`, where they stay on the local
 * server so that they can be followed.
 */
function getLinkContext(
  documents: SiteDocument[],
  requestUrl: URL,
): LinkContext {
  return {
    base: new URL(
      import.meta.env.DEV ? requestUrl.origin : import.meta.env.SITE,
    ),
    pagePaths: new Set(documents.map(({ path }) => path)),
  };
}

/** The .md file of one page. */
export async function renderDocument(
  path: string,
  requestUrl: URL,
): Promise<string> {
  const documents = await getDocuments();
  const document = documents.find((item) => item.path === path);
  if (!document) {
    throw new Error(`No Markdown version for ${path}`);
  }
  const body = await document.getBody(getLinkContext(documents, requestUrl));
  return `# ${document.title}\n\n${body}\n`;
}

/** llms-full.txt: the full text of every page. */
export async function renderFullText(requestUrl: URL): Promise<string> {
  const documents = await getDocuments();
  const context = getLinkContext(documents, requestUrl);
  const texts = await Promise.all(
    documents.map(async ({ getBody, path, title }) => {
      const url = new URL(path, context.base).href;
      return `# ${title}\n\n${markdownLabels.url}: ${url}\n\n${await getBody(context)}\n`;
    }),
  );
  return texts.join("\n---\n\n");
}

/** llms.txt, in the format of https://llmstxt.org/ */
export async function renderLlmsTxt(requestUrl: URL): Promise<string> {
  const documents = await getDocuments();
  const { base } = getLinkContext(documents, requestUrl);
  const toItem = ({ description, path, title }: SiteDocument) =>
    `- ${link(title, toMarkdownUrl(path, base))}: ${description.replace(/\s+/g, " ")}`;

  const sections = [
    {
      heading: site.navigationLabel,
      items: [
        ...documents.filter(({ section }) => !section).map(toItem),
        `- [${markdownLabels.fullText}](${new URL("/llms-full.txt", base).href})`,
      ],
    },
    ...navigation.map(({ id, label }) => ({
      heading: label,
      items: documents.filter(({ section }) => section === id).map(toItem),
    })),
  ].filter(({ items }) => items.length > 0);

  return [
    `# ${site.name}`,
    `> ${site.description}`,
    ...sections.map(
      ({ heading, items }) => `## ${heading}\n\n${items.join("\n")}`,
    ),
  ]
    .join("\n\n")
    .concat("\n");
}
