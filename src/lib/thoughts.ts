import { type CollectionEntry, getCollection } from "astro:content";

/** Every article, newest first. */
export async function getThoughts(): Promise<CollectionEntry<"thoughts">[]> {
  const thoughts = await getCollection("thoughts");
  return thoughts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}
