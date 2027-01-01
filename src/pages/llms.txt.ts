import type { APIRoute } from "astro";
import { renderLlmsTxt } from "../lib/documents";

export const GET: APIRoute = async ({ url }) =>
  new Response(await renderLlmsTxt(url), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
