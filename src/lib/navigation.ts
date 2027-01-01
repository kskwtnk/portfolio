import { getCollection } from "astro:content";
import { navigation } from "../site";

export interface NavigationItem {
  current: "page" | "true" | undefined;
  /** Undefined until the page exists, so the item renders without a link */
  href: string | undefined;
  label: string;
}

/** A page exists once it has a file in src/content/pages. */
export async function getNavigation(
  currentPath: string,
): Promise<NavigationItem[]> {
  const pageIds = new Set((await getCollection("pages")).map(({ id }) => id));

  return navigation.map(({ id, label, path }) => {
    const isAncestor = path !== "/" && currentPath.startsWith(path);
    return {
      current: currentPath === path ? "page" : isAncestor ? "true" : undefined,
      href: pageIds.has(id) ? path : undefined,
      label,
    };
  });
}
