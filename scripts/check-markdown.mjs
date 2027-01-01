// Checks the Markdown version of every page against the built site, served by
// `pnpm preview`. Run it with `pnpm check:markdown`, which builds first.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, globSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { markdownToMdast } from "satteri";
import { toMarkdownPath } from "../src/lib/paths.ts";
import { navigation } from "../src/site.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ASSETS = `${ROOT}.cloudflare/output/v1/workers/default/assets`;
const BROWSER_ACCEPT =
  "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8";
const START_TIMEOUT = 40_000;
const REQUEST_TIMEOUT = 10_000;

const failures = [];
const warnings = [];

function expect(condition, message) {
  if (!condition) {
    failures.push(message);
  }
}

async function getFreePort() {
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  server.close();
  await once(server, "close");
  return port;
}

// fetch() always sends an Accept header, so it cannot test a missing one
function get(origin, path, accept) {
  return new Promise((resolve, reject) => {
    const headers = accept ? { Accept: accept } : {};
    request(
      new URL(path, origin),
      { headers, timeout: REQUEST_TIMEOUT },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("error", reject);
        response.on("end", () =>
          resolve({
            body: Buffer.concat(chunks).toString("utf8"),
            status: response.statusCode,
            type: response.headers["content-type"] ?? "",
            vary: (response.headers.vary ?? "")
              .toLowerCase()
              .split(",")
              .map((name) => name.trim()),
          }),
        );
      },
    )
      .on("timeout", function onTimeout() {
        this.destroy(new Error(`Timed out: ${path}`));
      })
      .on("error", reject)
      .end();
  });
}

function startServer(port) {
  // Its own process group, so that the workerd processes stop with it
  const server = spawn(
    "pnpm",
    ["preview", "--host", "127.0.0.1", "--port", String(port), "--ignore-lock"],
    { cwd: ROOT, detached: true, stdio: ["ignore", "pipe", "pipe"] },
  );
  let output = "";
  for (const stream of [server.stdout, server.stderr]) {
    stream.on("data", (chunk) => {
      output += chunk;
    });
  }
  const stop = () => {
    try {
      process.kill(-server.pid, "SIGKILL");
    } catch {
      // Already stopped
    }
  };
  return { getOutput: () => output, server, stop };
}

async function waitUntilReady({ getOutput, server }, origin) {
  const deadline = Date.now() + START_TIMEOUT;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      break;
    }
    try {
      await get(origin, "/llms.txt");
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error(`pnpm preview did not start:\n${getOutput()}`);
}

/** Every page in the build, plus the ones that should be in it. */
function findPages() {
  const built = globSync("**/index.html", { cwd: ASSETS }).map(
    (file) => `/${file.slice(0, -"index.html".length)}`,
  );
  const topLevel = globSync("*.md", { cwd: `${ROOT}src/content/pages` })
    .filter((file) => file !== "404.md")
    .map((file) => (file === "index.md" ? "/" : `/${file.slice(0, -3)}/`));
  const entries = ["thoughts", "works"].flatMap((section) =>
    globSync("**/[^_]*.md", { cwd: `${ROOT}src/content/${section}` }).map(
      (file) => `/${section}/${file.replace(/(\/index)?\.md$/, "")}/`,
    ),
  );
  return [...new Set([...built, ...topLevel, ...entries])].sort();
}

function findUrls(markdown) {
  const urls = [];
  const visit = (node) => {
    if (["definition", "image", "link"].includes(node.type)) {
      urls.push(node.url);
    } else if (node.type === "html") {
      for (const [, url] of node.value.matchAll(
        /\s(?:href|src)=["']([^"']*)["']/g,
      )) {
        urls.push(url);
      }
    }
    node.children?.forEach(visit);
  };
  visit(markdownToMdast(markdown));
  return urls;
}

/** Returns the text of the .md file. */
async function checkPage(origin, page) {
  const markdownPath = toMarkdownPath(page);
  const [file, markdown, browser, noHeader] = await Promise.all([
    get(origin, markdownPath),
    get(origin, page, "text/markdown"),
    get(origin, page, BROWSER_ACCEPT),
    get(origin, page),
  ]);

  expect(file.status === 200, `${markdownPath}: status ${file.status}`);
  expect(
    /^text\/markdown;\s*charset=utf-8$/i.test(file.type),
    `${markdownPath}: Content-Type is "${file.type}"`,
  );
  expect(/^# \S/.test(file.body), `${markdownPath}: has no title`);

  const name = `${page} with Accept: text/markdown`;
  expect(markdown.status === 200, `${name}: status ${markdown.status}`);
  expect(
    /^text\/markdown;\s*charset=utf-8$/i.test(markdown.type),
    `${name}: Content-Type is "${markdown.type}"`,
  );
  expect(markdown.body === file.body, `${name}: differs from ${markdownPath}`);
  expect(markdown.vary.includes("accept"), `${name}: no Vary: Accept`);

  for (const [label, html] of [
    ["a browser Accept", browser],
    ["no Accept header", noHeader],
  ]) {
    const htmlName = `${page} with ${label}`;
    expect(html.status === 200, `${htmlName}: status ${html.status}`);
    expect(
      html.type.startsWith("text/html"),
      `${htmlName}: Content-Type is "${html.type}"`,
    );
    expect(html.vary.includes("accept"), `${htmlName}: no Vary: Accept`);
  }
  const alternate = browser.body
    .match(/<link\b[^>]*>/g)
    ?.find((tag) => tag.includes('type="text/markdown"'));
  expect(
    alternate?.includes(`href="${markdownPath}"`),
    `${page}: HTML does not link to ${markdownPath}. Pass hasMarkdown to BaseLayout`,
  );
  return file.body;
}

/** Every link must be absolute, and internal ones must lead somewhere. */
async function checkLinks(origin, siteOrigin, name, markdown, statuses) {
  for (const url of findUrls(markdown)) {
    if (!URL.canParse(url)) {
      failures.push(`${name}: link is not absolute: ${url}`);
      continue;
    }
    const target = new URL(url);
    if (target.origin !== siteOrigin) {
      continue;
    }
    const path = target.pathname;
    if (!statuses.has(path)) {
      statuses.set(path, (await get(origin, path)).status);
    }
    if (statuses.get(path) === 200) {
      continue;
    }
    const planned = navigation.some(
      (item) =>
        item.path === path &&
        !existsSync(`${ROOT}src/content/pages/${item.id}.md`),
    );
    if (planned && name !== "/llms.txt") {
      warnings.push(`${name}: links to ${path}, which is not built yet`);
    } else {
      failures.push(`${name}: dead link: ${url} (${statuses.get(path)})`);
    }
  }
}

async function checkSite(origin) {
  const pages = findPages();
  expect(pages.length > 0, "No pages found in the build");
  const [llms, fullText, missing] = await Promise.all([
    get(origin, "/llms.txt"),
    get(origin, "/llms-full.txt"),
    get(origin, "/no-such-page/", "text/markdown"),
  ]);
  for (const [name, { status, type }] of [
    ["/llms.txt", llms],
    ["/llms-full.txt", fullText],
  ]) {
    expect(status === 200, `${name}: status ${status}`);
    expect(
      /^text\/plain;\s*charset=utf-8$/i.test(type),
      `${name}: Content-Type is "${type}"`,
    );
  }
  expect(missing.status === 404, `Missing page: status ${missing.status}`);

  // The build writes the public origin into llms.txt
  const fullTextUrl = findUrls(llms.body).find((url) =>
    url.endsWith("/llms-full.txt"),
  );
  if (!fullTextUrl) {
    throw new Error("llms.txt does not link to llms-full.txt");
  }
  const siteOrigin = new URL(fullTextUrl).origin;

  const listed = findUrls(llms.body)
    .filter((url) => url.startsWith(siteOrigin) && url.endsWith(".md"))
    .map((url) => url.slice(siteOrigin.length));
  const expected = pages.map(toMarkdownPath);
  const files = globSync("**/*.md", { cwd: ASSETS }).map((file) => `/${file}`);
  for (const path of expected) {
    expect(listed.includes(path), `/llms.txt: does not list ${path}`);
  }
  for (const path of new Set([...listed, ...files])) {
    expect(expected.includes(path), `${path}: has no HTML page`);
  }

  const statuses = new Map();
  await checkLinks(origin, siteOrigin, "/llms.txt", llms.body, statuses);
  for (const page of pages) {
    const markdown = await checkPage(origin, page);
    await checkLinks(
      origin,
      siteOrigin,
      toMarkdownPath(page),
      markdown,
      statuses,
    );
    const [title, ...body] = markdown.split("\n\n");
    const text = [title, `URL: ${siteOrigin}${page}`, ...body].join("\n\n");
    expect(
      fullText.body.includes(text),
      `/llms-full.txt: does not contain the text of ${page}`,
    );
  }
  return pages;
}

const startedAt = Date.now();
const port = await getFreePort();
const origin = `http://127.0.0.1:${port}`;
const preview = startServer(port);
process.on("exit", preview.stop);
for (const signal of ["SIGHUP", "SIGINT", "SIGTERM"]) {
  process.on(signal, () => process.exit(1));
}

try {
  await waitUntilReady(preview, origin);
  const pages = await checkSite(origin);
  console.log(`Checked ${pages.length} pages:`);
  for (const page of pages) {
    console.log(`  ${page}`);
  }
} catch (error) {
  failures.push(error instanceof Error ? error.message : String(error));
}

for (const warning of warnings) {
  console.warn(`warning: ${warning}`);
}
for (const failure of failures) {
  console.error(`error: ${failure}`);
}
const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
console.log(
  failures.length > 0
    ? `Failed with ${failures.length} error(s) in ${seconds}s`
    : `Passed in ${seconds}s`,
);
process.exit(failures.length > 0 ? 1 : 0);
