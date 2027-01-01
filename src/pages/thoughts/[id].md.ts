import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";
import { thoughtToMarkdown } from "../../lib/markdown";
import { getThoughts } from "../../lib/thoughts";

export const getStaticPaths = (async () => {
  const thoughts = await getThoughts();
  return thoughts.map((thought) => ({
    params: { id: thought.id },
    props: { thought },
  }));
}) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET: APIRoute<Props> = ({ props }) =>
  new Response(thoughtToMarkdown(props.thought), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
