import { toMarkdownPath } from "./lib/paths";

interface MediaRange {
  quality: number;
  type: string;
}

function parseAccept(header: string): MediaRange[] {
  return header.split(",").map((range) => {
    const [type = "", ...parameters] = range
      .split(";")
      .map((part) => part.trim().toLowerCase());
    const quality = parameters.find((parameter) => parameter.startsWith("q="));
    return { quality: quality ? Number(quality.slice(2)) : 1, type };
  });
}

// Only an explicit text/markdown counts. Wildcards such as */* get HTML.
function prefersMarkdown(request: Request): boolean {
  const ranges = parseAccept(request.headers.get("Accept") ?? "");
  const qualityOf = (type: string) =>
    ranges.find((range) => range.type === type)?.quality ?? 0;
  const markdown = qualityOf("text/markdown");
  return markdown > 0 && markdown >= qualityOf("text/html");
}

function withVaryAccept(response: Response): Response {
  const copy = new Response(response.body, response);
  copy.headers.append("Vary", "Accept");
  return copy;
}

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);

    // `pnpm dev` transforms images on request, in a route of Astro itself.
    // The build writes them to /_astro/ instead and drops this branch.
    if (import.meta.env.DEV && url.pathname === "/_image/") {
      const { handle } = await import("@astrojs/cloudflare/handler");
      return handle(request, env, context);
    }

    // Page URLs end with a slash. Everything else is a file or a redirect.
    if (!url.pathname.endsWith("/")) {
      return env.ASSETS.fetch(request);
    }

    if (prefersMarkdown(request)) {
      const markdownUrl = new URL(toMarkdownPath(url.pathname), url);
      const markdown = await env.ASSETS.fetch(
        new Request(markdownUrl, request),
      );
      // Fall back to HTML for pages that have no Markdown version
      if (markdown.status !== 404) {
        return withVaryAccept(markdown);
      }
    }

    return withVaryAccept(await env.ASSETS.fetch(request));
  },
} satisfies ExportedHandler<Env>;
