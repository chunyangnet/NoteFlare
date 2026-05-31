#!/usr/bin/env node

import { existsSync } from "node:fs";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const outputDir = path.resolve(rootDir, process.env.NOTEFLARE_STATIC_OUT_DIR ?? "out-static");
const manifestPath = path.join(outputDir, "noteflare-static-manifest.json");
const requirePublicOrigin = ["1", "true", "yes"].includes(
  (process.env.NOTEFLARE_REQUIRE_EXPORT_PUBLIC_URL ?? "").trim().toLowerCase()
);
const failures = [];
const warnings = [];
const postProcessReplacementKeys = ["adminLinks", "commentForms", "contactForms"];
const nonSitemapPagePaths = new Set(["/rss.xml", "/sitemap.xml", "/robots.txt"]);
const privateRoutePrefixes = ["/admin", "/api", "/auth"];

function log(message) {
  process.stdout.write(`[noteflare-static-verify] ${message}\n`);
}

function fail(message) {
  failures.push(message);
}

function warn(message) {
  warnings.push(message);
}

function relative(filePath) {
  return path.relative(outputDir, filePath).replace(/\\/g, "/");
}

function isInsideDirectory(directory, target) {
  const rel = path.relative(directory, target);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

async function readText(filePath) {
  return readFile(filePath, "utf8");
}

async function walkFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...(await walkFiles(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

function assertFileExists(filePath, label) {
  if (!existsSync(filePath)) {
    fail(`${label} is missing: ${relative(filePath)}`);
  }
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function manifestStringArray(manifest, key, options = {}) {
  const value = manifest[key];

  if (!Array.isArray(value)) {
    fail(`Manifest ${key} list is missing or invalid.`);
    return [];
  }

  const items = [];

  value.forEach((item, index) => {
    if (typeof item !== "string") {
      fail(`Manifest ${key}[${index}] must be a string.`);
      return;
    }

    items.push(item);
  });

  if (options.nonEmpty && items.length === 0) {
    fail(`Manifest ${key} list is empty.`);
  }

  return items;
}

function isValidOriginString(value) {
  if (typeof value !== "string") {
    return false;
  }

  try {
    return new URL(value).origin === value;
  } catch {
    return false;
  }
}

function verifyManifestOrigin(manifest, key, options = {}) {
  const value = manifest[key];

  if (value === null || typeof value === "undefined") {
    if (options.required) {
      fail(`Manifest ${key} origin is missing.`);
    }

    return;
  }

  if (!isValidOriginString(value)) {
    fail(`Manifest ${key} must be a URL origin string.`);
  }
}

function verifyPostProcessReplacements(value) {
  if (!isRecord(value)) {
    fail("Manifest postProcessReplacements must be an object.");
    return null;
  }

  const replacements = {};

  for (const key of postProcessReplacementKeys) {
    const count = value[key];

    if (!Number.isInteger(count) || count < 0) {
      fail(`Manifest postProcessReplacements.${key} must be a non-negative integer.`);
      continue;
    }

    replacements[key] = count;
  }

  return replacements;
}

function verifyManifestMetadata(manifest) {
  if (typeof manifest.exportedAt !== "string" || Number.isNaN(Date.parse(manifest.exportedAt))) {
    fail("Manifest exportedAt must be a parseable timestamp string.");
  }

  verifyManifestOrigin(manifest, "sourceOrigin", { required: true });
  verifyManifestOrigin(manifest, "configuredSiteOrigin");
  verifyManifestOrigin(manifest, "publicOrigin");

  if (typeof manifest.staticExportMode !== "boolean") {
    fail("Manifest staticExportMode must be a boolean.");
  }

  manifestStringArray(manifest, "warnings");
  const replacements = verifyPostProcessReplacements(manifest.postProcessReplacements);

  if (manifest.staticExportMode === true && replacements) {
    for (const key of postProcessReplacementKeys) {
      if (replacements[key] > 0) {
        fail(`Static export mode should not require post-process replacements for ${key}; got ${replacements[key]}.`);
      }
    }
  }
}

function normalizeManifestFile(filePath) {
  return filePath.replace(/\\/g, "/");
}

function normalizeManifestFileForComparison(filePath) {
  return normalizeManifestFile(filePath).replace(/^\.\//, "");
}

function expectedPageFile(pagePath) {
  if (typeof pagePath !== "string" || !pagePath.startsWith("/")) {
    return null;
  }

  const normalized = pagePath.replace(/\/+$/g, "") || "/";
  const basename = path.posix.basename(normalized);
  const hasExtension = /\.[a-z0-9]+$/i.test(basename);
  const relativePath =
    normalized === "/"
      ? "index.html"
      : hasExtension
        ? normalized.slice(1)
        : `${normalized.slice(1)}/index.html`;
  const target = path.resolve(outputDir, relativePath);

  return isInsideDirectory(outputDir, target) ? target : null;
}

function expectedAssetFile(assetPath) {
  if (typeof assetPath !== "string" || !assetPath.startsWith("/")) {
    return null;
  }

  try {
    const url = new URL(assetPath, "http://noteflare.local");

    if (url.origin !== "http://noteflare.local") {
      return null;
    }

    const decoded = decodeURIComponent(url.pathname);
    const normalized = decoded.startsWith("/") ? decoded : `/${decoded}`;
    const basename = path.posix.basename(normalized);
    const hasExtension = /\.[a-z0-9]+$/i.test(basename);
    const relativePath = normalized.endsWith("/")
      ? `${normalized.slice(1)}${basename || "index.html"}`
      : hasExtension
        ? normalized.slice(1)
        : `${normalized.slice(1)}/${basename || "index.html"}`;
    const target = path.resolve(outputDir, relativePath);

    return isInsideDirectory(outputDir, target) ? target : null;
  } catch {
    return null;
  }
}

function originReadiness(origin) {
  if (!origin) {
    return {
      ok: false,
      reason: "missing"
    };
  }

  try {
    const url = new URL(origin);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";

    if (local || url.protocol !== "https:") {
      return {
        ok: false,
        reason: "not-production"
      };
    }
  } catch {
    return {
      ok: false,
      reason: "invalid"
    };
  }

  return {
    ok: true,
    reason: "ready"
  };
}

function verifyPublicOrigin(manifest) {
  const result = originReadiness(manifest.publicOrigin);

  if (result.ok) {
    return;
  }

  const message =
    result.reason === "missing"
      ? "NOTEFLARE_EXPORT_PUBLIC_URL was not set; RSS and sitemap may keep the crawl origin."
      : result.reason === "invalid"
        ? `Manifest publicOrigin is invalid: ${manifest.publicOrigin}`
        : `Manifest publicOrigin is not a production HTTPS origin: ${manifest.publicOrigin}`;

  if (requirePublicOrigin) {
    fail(`${message} Set NOTEFLARE_REQUIRE_EXPORT_PUBLIC_URL=0 to run a non-strict local verification.`);
    return;
  }

  warn(`${message} Set NOTEFLARE_REQUIRE_EXPORT_PUBLIC_URL=1 before final static publishing to make this a failure.`);
}

function normalizeOrigin(value) {
  return value ? new URL(value).origin : "";
}

function safeNormalizeOrigin(value) {
  try {
    return normalizeOrigin(value);
  } catch {
    return "";
  }
}

function expectedRobotsSitemapUrl(manifest) {
  const origin = safeNormalizeOrigin(manifest.publicOrigin) || safeNormalizeOrigin(manifest.sourceOrigin);

  return origin ? `${origin}/sitemap.xml` : "";
}

function normalizePathForBoundary(value) {
  if (typeof value !== "string") {
    return "";
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  try {
    const url = new URL(trimmed);
    return normalizePagePathForComparison(decodeURIComponent(url.pathname));
  } catch {
    const normalized = trimmed.replace(/\\/g, "/").replace(/^\.\//, "");
    const sitePath = normalized.startsWith("/") ? normalized : `/${normalized}`;
    return normalizePagePathForComparison(sitePath);
  }
}

function isPrivateRoutePath(value) {
  const normalized = normalizePathForBoundary(value);

  return privateRoutePrefixes.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`));
}

function normalizePagePathForComparison(pagePath) {
  if (typeof pagePath !== "string" || !pagePath.startsWith("/")) {
    return "";
  }

  return pagePath.replace(/\/+$/g, "") || "/";
}

function parseSitemapEntries(sitemapText, manifest) {
  const expectedOrigin = safeNormalizeOrigin(manifest.publicOrigin) || safeNormalizeOrigin(manifest.sourceOrigin);
  const entries = [];

  for (const match of sitemapText.matchAll(/<loc>(.*?)<\/loc>/g)) {
    const loc = match[1]?.trim();

    if (!loc) {
      continue;
    }

    try {
      const url = new URL(loc);

      if (expectedOrigin && url.origin !== expectedOrigin) {
        fail(`sitemap.xml loc uses ${url.origin}, expected ${expectedOrigin}: ${loc}`);
      }

      if (url.search || url.hash) {
        fail(`sitemap.xml loc must not include query or hash: ${loc}`);
      }

      if (isPrivateRoutePath(url.pathname)) {
        fail(`sitemap.xml loc exposes a private or dynamic route path: ${loc}`);
      }

      entries.push({
        loc,
        path: normalizePagePathForComparison(decodeURIComponent(url.pathname))
      });
    } catch {
      fail(`sitemap.xml contains an invalid loc URL: ${loc}`);
    }
  }

  return entries;
}

async function verifySitemapManifestParity(manifest, manifestPages) {
  const sitemapPath = path.join(outputDir, "sitemap.xml");
  const sitemapText = await readText(sitemapPath);
  const sitemapEntries = parseSitemapEntries(sitemapText, manifest);
  const sitemapPaths = new Set();
  const expectedPages = new Set(
    manifestPages
      .filter((page) => !nonSitemapPagePaths.has(page))
      .map(normalizePagePathForComparison)
      .filter(Boolean)
  );

  if (sitemapEntries.length === 0) {
    fail("sitemap.xml does not contain any loc entries.");
  }

  for (const entry of sitemapEntries) {
    if (sitemapPaths.has(entry.path)) {
      fail(`sitemap.xml contains a duplicate loc path: ${entry.path}`);
    }

    sitemapPaths.add(entry.path);

    if (!expectedPages.has(entry.path)) {
      fail(`sitemap.xml loc path is not exported as a public manifest page: ${entry.loc}`);
    }
  }

  for (const page of expectedPages) {
    if (!sitemapPaths.has(page)) {
      fail(`Manifest public page is missing from sitemap.xml: ${page}`);
    }
  }
}

function decodeXmlText(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&apos;/g, "'");
}

function extractXmlTagText(xml, tagName) {
  const match = xml.match(new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "i"));
  return match ? decodeXmlText(match[1].trim()) : "";
}

function parseFeedUrl(rawUrl, label, manifest) {
  if (!rawUrl) {
    fail(`rss.xml ${label} is missing.`);
    return null;
  }

  const expectedOrigin = safeNormalizeOrigin(manifest.publicOrigin) || safeNormalizeOrigin(manifest.sourceOrigin);

  try {
    const url = new URL(rawUrl);

    if (expectedOrigin && url.origin !== expectedOrigin) {
      fail(`rss.xml ${label} uses ${url.origin}, expected ${expectedOrigin}: ${rawUrl}`);
    }

    if (url.search || url.hash) {
      fail(`rss.xml ${label} must not include query or hash: ${rawUrl}`);
    }

    if (isPrivateRoutePath(url.pathname)) {
      fail(`rss.xml ${label} exposes a private or dynamic route path: ${rawUrl}`);
    }

    return {
      href: url.href,
      path: normalizePagePathForComparison(decodeURIComponent(url.pathname))
    };
  } catch {
    fail(`rss.xml ${label} is not a valid absolute URL: ${rawUrl}`);
    return null;
  }
}

async function verifyRssManifestParity(manifest, manifestPages) {
  const rssPath = path.join(outputDir, "rss.xml");
  const rssText = await readText(rssPath);
  const itemBlocks = Array.from(rssText.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)).map((match) => match[1] ?? "");
  const rssPostPaths = new Set();
  const expectedPostPages = new Set(
    manifestPages
      .map(normalizePagePathForComparison)
      .filter((page) => page.startsWith("/posts/"))
  );

  itemBlocks.forEach((item, index) => {
    const itemNumber = index + 1;
    const link = parseFeedUrl(extractXmlTagText(item, "link"), `item ${itemNumber} link`, manifest);
    const guid = parseFeedUrl(extractXmlTagText(item, "guid"), `item ${itemNumber} guid`, manifest);

    if (!link) {
      return;
    }

    if (guid && guid.path !== link.path) {
      fail(`rss.xml item ${itemNumber} guid path does not match its link path: ${guid.href} !== ${link.href}`);
    }

    if (rssPostPaths.has(link.path)) {
      fail(`rss.xml contains a duplicate post item path: ${link.path}`);
    }

    rssPostPaths.add(link.path);

    if (!expectedPostPages.has(link.path)) {
      fail(`rss.xml item link is not exported as a public post page: ${link.href}`);
    }
  });

  for (const page of expectedPostPages) {
    if (!rssPostPaths.has(page)) {
      fail(`Manifest public post page is missing from rss.xml: ${page}`);
    }
  }
}

async function verifyPublicOriginContent(manifest) {
  if (!originReadiness(manifest.publicOrigin).ok) {
    return;
  }

  const publicOrigin = normalizeOrigin(manifest.publicOrigin);
  const previousOrigins = [manifest.sourceOrigin, manifest.configuredSiteOrigin]
    .filter((origin) => origin && origin !== publicOrigin)
    .map(normalizeOrigin);

  for (const fileName of ["rss.xml", "sitemap.xml", "robots.txt"]) {
    const filePath = path.join(outputDir, fileName);
    const text = await readText(filePath);

    if (!text.includes(publicOrigin)) {
      fail(`${fileName} does not contain the configured public origin ${publicOrigin}.`);
    }

    for (const origin of previousOrigins) {
      if (text.includes(origin)) {
        fail(`${fileName} still contains crawl/configured origin ${origin} after public-origin rewrite.`);
      }
    }
  }
}

async function verifyManifest(manifest, files) {
  if (!isRecord(manifest)) {
    fail("Static manifest must be a JSON object.");
    return;
  }

  if (manifest.format !== "noteflare-static-export-v1.2") {
    fail(`Unexpected manifest format: ${manifest.format ?? "missing"}`);
  }

  verifyManifestMetadata(manifest);

  const manifestPages = manifestStringArray(manifest, "pages", { nonEmpty: true });
  const manifestAssets = manifestStringArray(manifest, "assets");
  const manifestFileList = manifestStringArray(manifest, "files", { nonEmpty: true });

  for (const page of manifestPages) {
    if (isPrivateRoutePath(page)) {
      fail(`Manifest pages includes a private or dynamic route path: ${page}`);
    }
  }

  for (const asset of manifestAssets) {
    if (isPrivateRoutePath(asset)) {
      fail(`Manifest assets includes a private or dynamic route path: ${asset}`);
    }
  }

  for (const file of manifestFileList) {
    if (isPrivateRoutePath(file)) {
      fail(`Manifest files includes a private or dynamic route path: ${file}`);
    }
  }

  for (const page of ["/", "/rss.xml", "/sitemap.xml", "/robots.txt"]) {
    if (!manifestPages.includes(page)) {
      fail(`Manifest pages does not include ${page}`);
    }
  }

  if (!manifestPages.includes("/links")) {
    fail("Manifest pages does not include /links");
  }

  if (manifestFileList.length === 0) {
    return;
  }

  await verifySitemapManifestParity(manifest, manifestPages);
  await verifyRssManifestParity(manifest, manifestPages);

  const manifestFiles = new Set(manifestFileList.map((file) => normalizeManifestFileForComparison(file)));

  for (const file of ["rss.xml", "sitemap.xml", "robots.txt"]) {
    if (!manifestFiles.has(file)) {
      fail(`Manifest files does not include required SEO file: ${file}`);
    }
  }

  for (const asset of manifestAssets) {
    const target = expectedAssetFile(asset);

    if (!target) {
      fail(`Manifest asset is not a safe site-relative path: ${asset}`);
      continue;
    }

    const relativeTarget = relative(target);

    if (!manifestFiles.has(relativeTarget)) {
      fail(`Manifest asset is not listed in manifest files: ${asset} -> ${relativeTarget}`);
    }

    if (!existsSync(target)) {
      fail(`Manifest asset output is missing on disk: ${asset} -> ${relativeTarget}`);
    }
  }

  for (const page of manifestPages) {
    const target = expectedPageFile(page);

    if (!target) {
      fail(`Manifest page is not a safe absolute path: ${page}`);
      continue;
    }

    if (!existsSync(target)) {
      fail(`Manifest page output is missing on disk: ${page} -> ${relative(target)}`);
    }
  }

  for (const file of manifestFileList) {
    const target = path.resolve(outputDir, normalizeManifestFile(file));

    if (!isInsideDirectory(outputDir, target)) {
      fail(`Manifest file escapes output directory: ${file}`);
      continue;
    }

    if (!existsSync(target)) {
      fail(`Manifest file is missing on disk: ${file}`);
    }
  }

  for (const file of files) {
    const relativeFile = relative(file);

    if (relativeFile === "noteflare-static-manifest.json") {
      continue;
    }

    if (!manifestFiles.has(relativeFile)) {
      fail(`Output file is not listed in manifest files: ${relativeFile}`);
    }
  }

  if (manifest.staticExportMode !== true) {
    warn("Manifest was exported from an external source URL; ensure that source was built with NOTEFLARE_STATIC_EXPORT=1.");
  }

  verifyPublicOrigin(manifest);
}

async function verifyDocuments(files) {
  const documents = files.filter((file) => /\.(html|xml)$/i.test(file));
  let commentReadonlyCount = 0;
  let contactReadonlyCount = 0;

  for (const file of documents) {
    const text = await readText(file);
    const name = relative(file);
    commentReadonlyCount += Array.from(text.matchAll(/data-noteflare-static-readonly=["']comments["']/g)).length;
    contactReadonlyCount += Array.from(text.matchAll(/data-noteflare-static-readonly=["']contact["']/g)).length;

    if (text.includes("localhost:3000")) {
      fail(`${name} contains localhost:3000`);
    }

    if (text.includes("/_next/image")) {
      fail(`${name} contains the dynamic Next image optimizer endpoint`);
    }

    if (/\baction=["']\/api\//i.test(text) || /\\"action\\":\\"\/api\//i.test(text)) {
      fail(`${name} contains a form posting to /api`);
    }

    if (/\bhref=["']\/api\//i.test(text) || /\\"href\\":\\"\/api\//i.test(text)) {
      fail(`${name} contains a visible link to /api`);
    }

    if (/\bhref=["']\/admin(?:["'/?#])/i.test(text) || /\\"href\\":\\"\/admin(?:["/?#])/i.test(text)) {
      fail(`${name} contains a visible admin link`);
    }
  }

  if (commentReadonlyCount === 0) {
    warn("No static comment-readonly notices were found. This is fine only when exported posts do not allow comments.");
  }

  if (contactReadonlyCount === 0) {
    fail("No static contact-readonly notice was found.");
  }
}

async function verifyLinksPage() {
  const linksPage = path.join(outputDir, "links", "index.html");

  assertFileExists(linksPage, "Links page");

  if (!existsSync(linksPage)) {
    return;
  }

  const text = await readText(linksPage);

  if (!text.includes("Friendly links")) {
    fail("links/index.html does not contain the configured links page heading.");
  }

  if (!text.includes("configured destination")) {
    fail("links/index.html does not contain the configured link count summary.");
  }

  if (!text.includes("Directory index") && !text.includes("No public links yet")) {
    fail("links/index.html does not contain a link directory or empty directory state.");
  }

  if (text.includes("Navigation and friendly-link settings are part of the admin settings surface.")) {
    fail("links/index.html still contains the old placeholder copy.");
  }
}

async function verifyRobotsTxt(manifest) {
  const robotsPath = path.join(outputDir, "robots.txt");

  assertFileExists(robotsPath, "Robots file");

  if (!existsSync(robotsPath)) {
    return;
  }

  const text = await readText(robotsPath);

  for (const line of ["User-agent: *", "Allow: /", "Disallow: /admin", "Disallow: /api", "Sitemap:"]) {
    if (!text.includes(line)) {
      fail(`robots.txt does not contain required directive: ${line}`);
    }
  }

  const sitemapUrls = Array.from(text.matchAll(/^Sitemap:\s*(\S+)\s*$/gim)).map((match) => match[1]);
  const expectedSitemap = expectedRobotsSitemapUrl(manifest);

  if (expectedSitemap && !sitemapUrls.includes(expectedSitemap)) {
    fail(`robots.txt Sitemap directive should point to ${expectedSitemap}.`);
  }
}

async function main() {
  if (!isInsideDirectory(rootDir, outputDir)) {
    throw new Error("NOTEFLARE_STATIC_OUT_DIR must resolve inside the NoteFlare project.");
  }

  assertFileExists(outputDir, "Static output directory");
  assertFileExists(manifestPath, "Static manifest");
  assertFileExists(path.join(outputDir, "index.html"), "Home page");
  assertFileExists(path.join(outputDir, "rss.xml"), "RSS feed");
  assertFileExists(path.join(outputDir, "sitemap.xml"), "Sitemap");
  assertFileExists(path.join(outputDir, "robots.txt"), "Robots file");
  assertFileExists(path.join(outputDir, "_next", "static"), "Next static asset directory");

  if (failures.length > 0) {
    return;
  }

  const manifest = JSON.parse(await readText(manifestPath));
  const files = await walkFiles(outputDir);
  const nextStatic = path.join(outputDir, "_next", "static");

  if (!(await stat(nextStatic)).isDirectory()) {
    fail("_next/static exists but is not a directory.");
  }

  await verifyManifest(manifest, files);
  await verifyDocuments(files);
  await verifyLinksPage();
  await verifyRobotsTxt(manifest);
  await verifyPublicOriginContent(manifest);

  if (warnings.length > 0) {
    warnings.forEach((message) => log(`Warning: ${message}`));
  }

  if (failures.length > 0) {
    failures.forEach((message) => log(`Error: ${message}`));
    process.exitCode = 1;
    return;
  }

  log(`Verified ${files.length} exported files in ${path.relative(rootDir, outputDir) || "."}`);
}

main().catch((error) => {
  log(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
