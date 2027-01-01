import { type CollectionEntry, getCollection } from "astro:content";

/** Every work, most recently started first. */
export async function getWorks(): Promise<CollectionEntry<"works">[]> {
  const works = await getCollection("works");
  return works.sort(
    (a, b) => b.data.startDate.getTime() - a.data.startDate.getTime(),
  );
}
