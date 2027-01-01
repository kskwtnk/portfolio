/**
 * Maps a page path to the path of its Markdown version.
 * "/" -> "/index.md", "/about/" -> "/about.md"
 */
export function toMarkdownPath(pagePath: string): string {
  return pagePath === "/" ? "/index.md" : `${pagePath.replace(/\/$/, "")}.md`;
}
