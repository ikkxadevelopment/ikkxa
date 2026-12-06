#!/usr/bin/env node
// Pre-release site check. No dependencies: Node 22+ only.
//
//   node scripts/seo-check.mjs [base-url] [--sample N] [--delay ms] [--mobile]
//
//   base-url   site to check (default https://www.ikkxa.com)
//   --sample   how many addresses to open from each of the four sitemaps
//              (default 15; 0 skips the sitemap check; "all" opens every one)
//   --delay    pause between requests in ms (default 400). The backend limits
//              requests per minute, so do not hammer it.
//   --mobile   also open a few pages in headless Chrome at phone width and
//              fail if any scrolls sideways (needs Chrome; set CHROME_PATH if
//              it is not in a standard place)
//
// It fails (exit code 1) when:
//   - a sitemap cannot be read, or a sampled sitemap address does not answer 200
//   - a key page has no title, no description, no canonical or no main heading,
//     or an Arabic page has a title without Arabic text
//   - a baseline security header is missing, or X-Powered-By is sent
//   - (--mobile) a page is wider than a phone screen
// Things that are only untidy (long titles, several h1) are printed as warnings.

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(name);
  return i > -1 ? args[i + 1] : dflt;
};
const BASE = (args.find((a) => /^https?:\/\//.test(a)) || "https://www.ikkxa.com").replace(/\/+$/, "");
const SAMPLE = flag("--sample", "15");
const DELAY = Number(flag("--delay", 400));
const MOBILE = args.includes("--mobile");

const LOCALES = ["en-SA", "ar-SA", "en-AE", "ar-AE"];
const UA = "Mozilla/5.0 (compatible; ikkxa-site-check)";
const ARABIC = /[؀-ۿ]/;

const failures = [];
const warnings = [];
const fail = (msg) => { failures.push(msg); console.log(`  FAIL  ${msg}`); };
const warn = (msg) => { warnings.push(msg); console.log(`  warn  ${msg}`); };
const ok = (msg) => console.log(`  ok    ${msg}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// One GET, without following redirects, retried once when the server is busy.
async function get(url) {
  for (let attempt = 0; ; attempt++) {
    await sleep(DELAY);
    try {
      const res = await fetch(url, { redirect: "manual", headers: { "user-agent": UA, accept: "text/html,application/xml" } });
      if ((res.status === 429 || res.status >= 500) && attempt === 0) {
        await sleep(5000);
        continue;
      }
      return { status: res.status, headers: res.headers, body: await res.text() };
    } catch (error) {
      if (attempt === 0) continue;
      return { status: 0, headers: new Headers(), body: "", error: String(error) };
    }
  }
}

const decode = (s) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const first = (html, re) => {
  const m = html.match(re);
  return m ? decode(m[1]).trim() : "";
};
// Sitemap addresses always name www.ikkxa.com; open them on the site under test.
const onBase = (url) => BASE + url.replace(/^https?:\/\/[^/]+/, "");

// ---------------------------------------------------------------- headers
async function checkHeaders() {
  console.log(`\nSecurity headers (${BASE}/en-SA)`);
  const { status, headers } = await get(`${BASE}/en-SA`);
  if (status !== 200) return fail(`/en-SA answered ${status}`);
  for (const name of ["x-content-type-options", "referrer-policy", "permissions-policy"]) {
    headers.get(name) ? ok(name) : fail(`missing header ${name}`);
  }
  const framed = headers.get("x-frame-options") || /frame-ancestors/.test(headers.get("content-security-policy") || "");
  framed ? ok("framing protection") : fail("missing X-Frame-Options / frame-ancestors");
  headers.get("x-powered-by") ? fail("X-Powered-By is sent") : ok("no X-Powered-By");
  const cookies = headers.getSetCookie?.() || [];
  if (BASE.startsWith("https://")) {
    cookies.filter((c) => !/;\s*secure/i.test(c)).forEach((c) => fail(`cookie without Secure: ${c.split("=")[0]}`));
    if (cookies.length && cookies.every((c) => /;\s*secure/i.test(c))) ok("cookies are Secure");
  }
}

// ---------------------------------------------------------------- pages
async function checkPage(pathname) {
  const { status, body } = await get(`${BASE}${pathname}`);
  if (status !== 200) return fail(`${pathname} answered ${status}`);
  const title = first(body, /<title>([\s\S]*?)<\/title>/);
  const description = first(body, /<meta name="description" content="([^"]*)"/);
  const canonical = first(body, /<link rel="canonical" href="([^"]*)"/);
  const h1 = (body.match(/<h1[\s>]/g) || []).length;
  const problems = [];
  if (!title) problems.push("no title");
  if (!description) problems.push("no description");
  if (!canonical) problems.push("no canonical");
  if (h1 === 0) problems.push("no main heading (h1)");
  if (pathname.startsWith("/ar-") && title && !ARABIC.test(title)) problems.push("Arabic page with a title that has no Arabic");
  if (problems.length) return fail(`${pathname}: ${problems.join(", ")}`);
  if (title.length < 15 || title.length > 70) warn(`${pathname}: title is ${title.length} characters`);
  if (description.length < 50 || description.length > 170) warn(`${pathname}: description is ${description.length} characters`);
  if (h1 > 1) warn(`${pathname}: ${h1} main headings`);
  ok(`${pathname}  "${title.slice(0, 60)}"`);
}

// ---------------------------------------------------------------- sitemaps
async function readSitemap(locale) {
  const { status, body } = await get(`${BASE}/sitemap/${locale}.xml`);
  if (status !== 200) {
    fail(`sitemap ${locale} answered ${status}`);
    return [];
  }
  const urls = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]));
  if (!urls.length) fail(`sitemap ${locale} lists no addresses`);
  return urls;
}

function pick(list, n) {
  if (n === "all" || list.length <= Number(n)) return list;
  const copy = [...list];
  const out = [];
  while (out.length < Number(n)) out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  return out;
}

async function checkSitemaps() {
  const samples = {};
  for (const locale of LOCALES) {
    console.log(`\nSitemap ${locale}`);
    const urls = await readSitemap(locale);
    if (!urls.length) continue;
    ok(`${urls.length} addresses listed`);
    samples[locale] = urls;
    if (SAMPLE === "0") continue;
    let bad = 0;
    const chosen = pick(urls, SAMPLE);
    for (const url of chosen) {
      const { status, headers } = await get(onBase(url));
      if (status === 200) continue;
      bad++;
      const where = status >= 300 && status < 400 ? ` → ${headers.get("location")}` : "";
      fail(`${url.replace(/^https?:\/\/[^/]+/, "")} answered ${status}${where}`);
    }
    if (!bad) ok(`${chosen.length} sampled addresses all answer 200`);
  }
  return samples;
}

// ---------------------------------------------------------------- phone width
function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];
  return candidates.find((p) => p && fs.existsSync(p));
}

async function checkPhoneWidth(pathnames) {
  console.log("\nPhone width (360 px)");
  const chromePath = findChrome();
  if (!chromePath) return fail("--mobile was asked for but Chrome was not found (set CHROME_PATH)");
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "site-check-"));
  const port = 9400 + Math.floor(Math.random() * 400);
  const chrome = spawn(chromePath, [
    "--headless=new", "--no-sandbox", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    "--no-first-run", "--disable-extensions", "about:blank",
  ], { stdio: "ignore" });
  let ws;
  try {
    let target;
    for (let i = 0; i < 60 && !target; i++) {
      await sleep(250);
      try {
        target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
      } catch {}
    }
    if (!target) return fail("could not start headless Chrome");
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    let id = 0;
    const pending = new Map();
    ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); }
    };
    const send = (method, params = {}) => new Promise((resolve) => {
      pending.set(++id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
    await send("Page.enable");
    await send("Network.enable");
    // Do not report these test visits to the analytics and ad pixels.
    await send("Network.setBlockedURLs", { urls: ["*analytics.tiktok.com*", "*connect.facebook.net*", "*facebook.com/tr*", "*googletagmanager.com*", "*google-analytics.com*", "*/_vercel/*"] });
    await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 780, deviceScaleFactor: 2, mobile: true });
    for (const pathname of pathnames) {
      await send("Page.navigate", { url: `${BASE}${pathname}` });
      await sleep(5000);
      const result = await send("Runtime.evaluate", {
        expression: "JSON.stringify({ page: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth })",
        returnByValue: true,
      });
      const { page, screen } = JSON.parse(result.result.value);
      page > screen + 1 ? fail(`${pathname} is ${page} px wide on a ${screen} px screen`) : ok(`${pathname} fits (${page} px)`);
    }
  } finally {
    try { ws?.close(); } catch {}
    chrome.kill("SIGKILL");
    await sleep(300);
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------- run
console.log(`Checking ${BASE}`);
await checkHeaders();

const sitemaps = await checkSitemaps();
// One category, product and blog post per check, taken from the sitemap so
// they exist on the backend this site talks to.
const fromSitemap = (locale, part) =>
  (sitemaps[locale] || []).map((u) => u.replace(/^https?:\/\/[^/]+/, "")).find((p) => p.includes(part));

console.log("\nKey pages");
const pages = [
  ...LOCALES.map((l) => `/${l}`),
  "/en-SA/categories", "/en-SA/blogs", "/ar-SA/blogs", "/en-SA/contact-us", "/en-SA/partners", "/ar-SA/partners",
  ...["en-SA", "ar-SA", "en-AE", "ar-AE"].flatMap((l) => [fromSitemap(l, "/categories/"), fromSitemap(l, "/products/")]),
  fromSitemap("en-SA", "/blogs/"),
].filter(Boolean);
for (const pathname of [...new Set(pages)]) await checkPage(pathname);

if (MOBILE) {
  await checkPhoneWidth(
    ["/en-SA", "/ar-SA", fromSitemap("en-SA", "/categories/"), fromSitemap("en-SA", "/products/"), fromSitemap("ar-SA", "/products/")].filter(Boolean)
  );
}

console.log(`\n${failures.length} failure(s), ${warnings.length} warning(s).`);
if (failures.length) {
  console.log(failures.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}
