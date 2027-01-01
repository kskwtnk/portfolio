import type { CollectionEntry } from "astro:content";
import { labels } from "../site";
import { formatDate } from "./date";

/** Builds the Markdown version of an article from the same entry as the HTML. */
export function thoughtToMarkdown(
  thought: CollectionEntry<"thoughts">,
): string {
  const { date, title, updatedDate } = thought.data;
  const dates = [`- ${labels.published}: ${formatDate(date)}`];
  if (updatedDate) {
    dates.push(`- ${labels.updated}: ${formatDate(updatedDate)}`);
  }
  return `# ${title}\n\n${dates.join("\n")}\n\n${thought.body?.trim() ?? ""}\n`;
}
