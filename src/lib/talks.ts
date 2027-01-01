import { type CollectionEntry, getCollection } from "astro:content";

export interface TalkYear {
  talks: CollectionEntry<"talks">["data"];
  year: string;
}

/** Every talk grouped by year, newest first. The file name is the year. */
export async function getTalkYears(): Promise<TalkYear[]> {
  const files = await getCollection("talks");
  return files
    .map(({ data, id }) => ({
      talks: data.toSorted((a, b) => b.date.getTime() - a.date.getTime()),
      year: id,
    }))
    .sort((a, b) => Number(b.year) - Number(a.year));
}
