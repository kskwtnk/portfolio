import { type CollectionEntry, getCollection } from "astro:content";

// TODO(#354): remove this filter to publish every article
const PUBLISHED_IDS = ["20260311-exporting-thought"];

/** Published articles, newest first. */
export async function getThoughts(): Promise<CollectionEntry<"thoughts">[]> {
  const thoughts = await getCollection("thoughts", ({ id }) =>
    PUBLISHED_IDS.includes(id),
  );
  return thoughts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}
