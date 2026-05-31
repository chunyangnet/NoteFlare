#!/usr/bin/env node

import { spawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const outputDir = path.resolve(rootDir, process.env.NOTEFLARE_STATIC_OUT_DIR ?? "out-static");
const explicitSourceUrl = process.env.NOTEFLARE_EXPORT_SOURCE_URL?.trim();
const exportPort = parseExportPort(process.env.NOTEFLARE_EXPORT_PORT ?? "3210");
const sourceOrigin = explicitSourceUrl ? normalizeOrigin(explicitSourceUrl) : `http://127.0.0.1:${exportPort}`;
const configuredSiteOrigin = normalizeOptionalOrigin(process.env.NEXT_PUBLIC_SITE_URL);
const publicOrigin = normalizeOptionalOrigin(process.env.NOTEFLARE_EXPORT_PUBLIC_URL);
const defaultSiteOrigin = "http://localhost:3000";
const nextCli = path.join(rootDir, "node_modules", "next", "dist", "bin", "next");
const pagePaths = new Set();
const assetPaths = new Set();
const writtenFiles = new Set();
const warnings = [];
const postProcessReplacements = {
  adminLinks: 0,
  commentForms: 0,
  contactForms: 0
};
const blockedOutputRoots = new Set([".next", "docs", "node_modules", "scripts", "src", "supabase"]);

function log(message) {
  process.stdout.write(`[noteflare-static] ${message}\n`);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeOrigin(value) {
  return new URL(value).origin;
}

function normalizeOptionalOrigin(value) {
  if (!value?.trim()) {
    return "";
  }

  return normalizeOrigin(value.trim());
}

function parseExportPort(value) {
  const port = Number(value);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`NOTEFLARE_EXPORT_PORT must be a TCP port number, received: ${value}`);
  }

  return port;
}

function isInsideDirectory(directory, target) {
  const relative = path.relative(directory, target);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function assertSafeOutputDirectory() {
  const relative = path.relative(rootDir, outputDir);

  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("NOTEFLARE_STATIC_OUT_DIR must resolve to a directory inside the NoteFlare project.");
  }

  const topLevel = relative.split(path.sep)[0];

  if (blockedOutputRoots.has(topLevel)) {
    throw new Error(`Refusing to use protected project directory as static export output: ${relative}`);
  }

  if (existsSync(outputDir) && !statSync(outputDir).isDirectory()) {
    throw new Error(`NOTEFLARE_STATIC_OUT_DIR must be a directory, but an existing file was found: ${relative}`);
  }
}

function safeOutputPath(pathname, fallbackFile = "index.html") {
  const decoded = decodeURIComponent(pathname);
  const normalized = decoded.startsWith("/") ? decoded : `/${decoded}`;
  const hasExtension = /\.[a-z0-9]+$/i.test(path.posix.basename(normalized));
  const relativePath = normalized.endsWith("/")
    ? `${normalized.slice(1)}${fallbackFile}`
    : hasExtension
      ? normalized.slice(1)
      : `${normalized.slice(1)}/${fallbackFile}`;
  const target = path.resolve(outputDir, relativePath || fallbackFile);

  if (!isInsideDirectory(outputDir, target)) {
    throw new Error(`Refusing to write outside export directory: ${pathname}`);
  }

  return target;
}

async function ensureParent(filePath) {
  await mkdir(path.dirname(filePath), { recursive: true });
}

async function fetchBuffer(url) {
  const response = await fetch(url, {
    headers: {
      "user-agent": "NoteFlare static exporter"
    }
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText} for ${url}`);
  }

  return {
    buffer: Buffer.from(await response.arrayBuffer()),
    contentType: response.headers.get("content-type") ?? ""
  };
}

async function fetchText(url) {
  const { buffer, contentType } = await fetchBuffer(url);
  return {
    text: buffer.toString("utf8"),
    contentType
  };
}

function routeUrl(pathname) {
  return new URL(pathname, sourceOrigin).toString();
}

function parseSitemapPaths(sitemap) {
  return Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g))
    .map((match) => match[1]?.trim())
    .filter(Boolean)
    .map((loc) => new URL(loc).pathname)
    .filter((pathname) => !pathname.startsWith("/admin") && !pathname.startsWith("/api"));
}

function rewriteDocument(text, type) {
  const replacement = type === "feed" ? publicOrigin || sourceOrigin : publicOrigin;
  const origins = Array.from(new Set([sourceOrigin, configuredSiteOrigin, defaultSiteOrigin].filter(Boolean)));

  return origins.reduce(
    (current, origin) => current.replace(new RegExp(escapeRegExp(origin), "g"), replacement),
    text
  );
}

function readonlyNotice(kind) {
  const copy =
    kind === "comments"
      ? "Comment submissions are unavailable on this static copy."
      : "Contact submissions are unavailable on this static copy.";

  return `<div class="mt-8 rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-5 text-sm leading-6 text-[var(--nf-text-muted)]" data-noteflare-static-readonly="${kind}"><strong class="block text-[var(--nf-text)]">Static export</strong><span>${copy}</span></div>`;
}

function replaceWithCount(text, pattern, replacement, onMatch) {
  return text.replace(pattern, () => {
    onMatch();
    return replacement;
  });
}

function prepareStaticHtml(text) {
  let html = text;

  html = replaceWithCount(
    html,
    /<form\b(?=[^>]*\baction=["']\/api\/comments["'])[\s\S]*?<\/form>/gi,
    readonlyNotice("comments"),
    () => {
      postProcessReplacements.commentForms += 1;
    }
  );
  html = replaceWithCount(
    html,
    /<form\b(?=[^>]*\baction=["']\/api\/contact["'])[\s\S]*?<\/form>/gi,
    readonlyNotice("contact"),
    () => {
      postProcessReplacements.contactForms += 1;
    }
  );
  html = replaceWithCount(
    html,
    /<a\b(?=[^>]*\bhref=["']\/admin(?:["'/?#]))[\s\S]*?<\/a>/gi,
    "",
    () => {
      postProcessReplacements.adminLinks += 1;
    }
  );

  return html;
}

function toAssetPath(candidate, currentPagePath) {
  if (
    !candidate ||
    candidate.startsWith("#") ||
    candidate.startsWith("data:") ||
    candidate.startsWith("mailto:") ||
    candidate.startsWith("tel:")
  ) {
    return null;
  }

  const url = new URL(candidate, routeUrl(currentPagePath));

  if (![sourceOrigin, configuredSiteOrigin].filter(Boolean).includes(url.origin)) {
    return null;
  }

  if (!/\.(css|js|mjs|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|map)$/i.test(url.pathname)) {
    return null;
  }

  return `${url.pathname}${url.search}`;
}

function collectAssetCandidates(text, currentPagePath) {
  const srcsetCandidates = Array.from(text.matchAll(/\b(?:srcset|imagesrcset)=["']([^"']+)["']/gi)).flatMap((match) =>
    splitSrcset(match[1] ?? "")
  );
  const candidates = [
    ...Array.from(text.matchAll(/\b(?:href|src|poster)=["']([^"']+)["']/gi)).map((match) => match[1]),
    ...srcsetCandidates,
    ...Array.from(text.matchAll(/url\((?:["']?)([^"')]+)(?:["']?)\)/gi)).map((match) => match[1]),
    ...Array.from(text.matchAll(/@import\s+(?:url\()?["']?([^"')\s;]+)["']?\)?/gi)).map((match) => match[1])
  ];

  for (const candidate of candidates) {
    const assetPath = toAssetPath(candidate ?? "", currentPagePath);

    if (assetPath) {
      assetPaths.add(assetPath);
    }
  }
}

function splitSrcset(srcset) {
  return srcset
    .split(",")
    .map((candidate) => candidate.trim().split(/\s+/)[0])
    .filter(Boolean);
}

async function writePage(pathname) {
  const url = routeUrl(pathname);
  const { text, contentType } = await fetchText(url);
  const isHtml = contentType.includes("text/html");
  const target = safeOutputPath(pathname, isHtml ? "index.html" : path.posix.basename(pathname));
  const body = isHtml ? prepareStaticHtml(text) : text;
  const rewritten = rewriteDocument(body, isHtml ? "html" : "feed");

  await ensureParent(target);
  await writeFile(target, rewritten, "utf8");
  writtenFiles.add(path.relative(outputDir, target).replace(/\\/g, "/"));

  if (isHtml) {
    collectAssetCandidates(text, pathname);
  }
}

async function writeAsset(assetPathWithSearch) {
  const url = new URL(assetPathWithSearch, sourceOrigin);
  const { buffer } = await fetchBuffer(url.toString());
  const target = safeOutputPath(url.pathname, path.posix.basename(url.pathname));
  const isCss = /\.css$/i.test(url.pathname);
  const body = isCss ? rewriteDocument(buffer.toString("utf8"), "asset") : buffer;

  await ensureParent(target);
  await writeFile(target, body);
  writtenFiles.add(path.relative(outputDir, target).replace(/\\/g, "/"));

  if (isCss) {
    collectAssetCandidates(buffer.toString("utf8"), url.pathname);
  }
}

async function writeQueuedAssets() {
  const copiedAssets = new Set();

  while (true) {
    const nextAsset = Array.from(assetPaths).find((assetPath) => !copiedAssets.has(assetPath));

    if (!nextAsset) {
      return;
    }

    copiedAssets.add(nextAsset);
    log(`Copying asset ${nextAsset}`);
    await writeAsset(nextAsset);
  }
}

async function waitForServer() {
  const startedAt = Date.now();
  let lastError = "";

  while (Date.now() - startedAt < 30_000) {
    try {
      const response = await fetch(sourceOrigin);

      if (response.ok) {
        return;
      }

      lastError = `${response.status} ${response.statusText}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(`Timed out waiting for ${sourceOrigin}. Last error: ${lastError}`);
}

async function buildStaticProductionBundle() {
  if (!existsSync(nextCli)) {
    throw new Error("Could not find local Next.js binary. Run dependency installation first.");
  }

  log("Building production bundle with NOTEFLARE_STATIC_EXPORT=1");

  const child = spawn(process.execPath, [nextCli, "build"], {
    cwd: rootDir,
    env: {
      ...process.env,
      NEXT_TELEMETRY_DISABLED: "1",
      NOTEFLARE_STATIC_EXPORT: "1"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });

  child.stdout.on("data", (chunk) => process.stdout.write(chunk));
  child.stderr.on("data", (chunk) => process.stderr.write(chunk));

  const exitCode = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => resolve(code ?? 1));
  });

  if (exitCode !== 0) {
    throw new Error(`Static production build failed with exit code ${exitCode}.`);
  }
}

async function startNextServer() {
  if (!existsSync(path.join(rootDir, ".next", "BUILD_ID"))) {
    throw new Error("No production build found. Static export should build automatically before starting the server.");
  }

  if (!existsSync(nextCli)) {
    throw new Error("Could not find local Next.js binary. Run dependency installation first.");
  }

  const child = spawn(process.execPath, [nextCli, "start", "--hostname", "127.0.0.1", "--port", String(exportPort)], {
    cwd: rootDir,
    env: {
      ...process.env,
      NEXT_TELEMETRY_DISABLED: "1",
      NOTEFLARE_STATIC_EXPORT: "1"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });

  child.stdout.on("data", (chunk) => process.stdout.write(chunk));
  child.stderr.on("data", (chunk) => process.stderr.write(chunk));

  try {
    await waitForServer();
    return child;
  } catch (error) {
    await stopNextServer(child);
    throw error;
  }
}

async function stopNextServer(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  let exited = false;
  child.once("exit", () => {
    exited = true;
  });
  child.kill("SIGTERM");

  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 2000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });

  if (!exited) {
    child.kill("SIGKILL");
  }
}

async function writeManifest() {
  const manifest = {
    format: "noteflare-static-export-v1.2",
    exportedAt: new Date().toISOString(),
    sourceOrigin,
    configuredSiteOrigin: configuredSiteOrigin || null,
    publicOrigin: publicOrigin || null,
    staticExportMode: !explicitSourceUrl,
    pages: Array.from(pagePaths).sort(),
    assets: Array.from(assetPaths).sort(),
    files: Array.from(writtenFiles).sort(),
    postProcessReplacements,
    warnings
  };
  const target = path.join(outputDir, "noteflare-static-manifest.json");

  await writeFile(target, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

async function main() {
  let server = null;

  if (!publicOrigin) {
    warnings.push(
      "NOTEFLARE_EXPORT_PUBLIC_URL was not set; HTML links are exported as site-relative, while sitemap and RSS keep the source origin."
    );
  }

  assertSafeOutputDirectory();

  try {
    if (!explicitSourceUrl) {
      await buildStaticProductionBundle();
      log(`Starting local production server on ${sourceOrigin}`);
      server = await startNextServer();
    } else {
      warnings.push("NOTEFLARE_EXPORT_SOURCE_URL was set; verifier expects the source server to be built with NOTEFLARE_STATIC_EXPORT=1.");
      await waitForServer();
    }

    await rm(outputDir, { recursive: true, force: true });
    await mkdir(outputDir, { recursive: true });

    const sitemap = await fetchText(routeUrl("/sitemap.xml"));
    const sitemapPaths = parseSitemapPaths(sitemap.text);
    pagePaths.add("/");
    pagePaths.add("/rss.xml");
    pagePaths.add("/sitemap.xml");
    pagePaths.add("/robots.txt");
    sitemapPaths.forEach((pathname) => pagePaths.add(pathname));

    for (const pathname of pagePaths) {
      log(`Exporting ${pathname}`);
      await writePage(pathname);
    }

    await writeQueuedAssets();

    await writeManifest();
    log(`Exported ${writtenFiles.size} files to ${path.relative(rootDir, outputDir)}`);

    if (warnings.length > 0) {
      warnings.forEach((warning) => log(`Warning: ${warning}`));
    }
  } finally {
    await stopNextServer(server);
  }
}

main().catch(async (error) => {
  log(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
