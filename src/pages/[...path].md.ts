import type { APIRoute, GetStaticPaths } from "astro";
import { getDocuments, renderDocument } from "../lib/documents";
import { toMarkdownPath } from "../lib/paths";

// The Markdown version of every page
export const getStaticPaths = (async () => {
  const documents = await getDocuments();
  return documents.map(({ path }) => ({
    params: { path: toMarkdownPath(path).slice(1, -".md".length) },
    props: { pagePath: path },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ pagePath: string }> = async ({ props, url }) =>
  new Response(await renderDocument(props.pagePath, url), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
