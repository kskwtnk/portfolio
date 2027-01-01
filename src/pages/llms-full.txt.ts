import type { APIRoute } from "astro";
import { renderFullText } from "../lib/documents";

export const GET: APIRoute = async ({ url }) =>
  new Response(await renderFullText(url), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
