// Measures what each page downloads and how fast it shows, against a running production server:
//   pnpm build && pnpm start --port 3300     then     node scripts/measure-pages.mjs http://localhost:3300
// Each page is opened RUNS times (default 3) in a fresh browser with an empty cache, on a normal and on a Fast 4G line; the
// median is printed. "images" is what arrives without scrolling; "scrolled" is after going to the end of the page.
// "renderer" is the memory of the page's whole process, decoded pictures included.
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:3000";
const RUNS = Number(process.env.RUNS ?? 3);
const PAGES = (process.env.PAGES ?? "/card-demo,/collection,/campaign,/campaign/goliath,/gacha").split(",");
/** A player some way in: these cards owned and every stage open. */
const CARDS = (process.env.CARDS ?? "adam,eve,cain,abel,seth,enoch,noah,moses,aaron,miriam,joshua,jochebed,zipporah,rahab,caleb,david,jonathan,samuel,saul,abigail,michal,elijah,elisha,naaman,jehu,daniel,esther,haman,nehemiah,peter").split(",");
const SAVE = JSON.stringify({ state: { cleared: { eden: 1, ark: 1, redSea: 1, jericho: 1, goliath: 1, carmel: 1, lions: 1, temptation: 1, gerasa: 1 }, collection: Object.fromEntries(CARDS.map((c) => [c, 1])), history: [], points: 0 }, version: 0 });
const LINES = { normal: null, "Fast 4G": { offline: false, latency: 165, downloadThroughput: (9e6 / 8) * 0.9, uploadThroughput: (1.5e6 / 8) * 0.9 } };
const median = (v) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
const MB = (b) => `${(b / 1e6).toFixed(2)} MB`;

async function open(path, line, viewport) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  await context.addInitScript((save) => localStorage.setItem("bible-quest-campaign", save), SAVE);
  await context.addInitScript(() => {
    window.__lcp = 0;
    new PerformanceObserver((list) => (window.__lcp = list.getEntries().at(-1).startTime)).observe({ type: "largest-contentful-paint", buffered: true });
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Performance.enable");
  if (line) await cdp.send("Network.emulateNetworkConditions", line);
  const images = new Set();
  let imageBytes = 0, allBytes = 0, imageCount = 0;
  cdp.on("Network.responseReceived", (e) => e.type === "Image" && images.add(e.requestId));
  cdp.on("Network.loadingFinished", (e) => {
    allBytes += e.encodedDataLength;
    if (!images.has(e.requestId)) return;
    imageBytes += e.encodedDataLength;
    imageCount++;
  });
  const quiet = async () => {
    for (let last = -1; last !== allBytes; ) {
      last = allBytes;
      await page.waitForTimeout(1500);
    }
  };
  await page.goto(BASE + path, { waitUntil: "load", timeout: 180_000 });
  const load = await page.evaluate(() => performance.getEntriesByType("navigation")[0].loadEventEnd);
  await quiet();
  const metrics = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const { processInfo } = await (await browser.newBrowserCDPSession()).send("SystemInfo.getProcessInfo");
  const rss = Math.max(...processInfo.filter((p) => p.type === "renderer").map((p) => Number(execFileSync("ps", ["-o", "rss=", "-p", String(p.id)])) * 1024));
  const first = { load, lcp: await page.evaluate(() => window.__lcp), images: imageBytes, count: imageCount, all: allBytes, nodes: metrics.Nodes, heap: metrics.JSHeapUsedSize, rss };
  if (!line) {
    for (let y = 0, end = 1; y < end; y += viewport.height * 0.8) {
      end = await page.evaluate((to) => (window.scrollTo(0, to), document.documentElement.scrollHeight), y);
      await page.waitForTimeout(60);
    }
    await quiet();
  }
  await browser.close();
  return { ...first, scrolled: imageBytes };
}

for (const [name, line] of Object.entries(LINES)) {
  console.log(`\n${name}, 1440×900, median of ${RUNS}\n| page | load | LCP | images | (files) | all | scrolled | DOM nodes | JS heap | renderer |\n|---|---|---|---|---|---|---|---|---|---|`);
  for (const path of PAGES) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) runs.push(await open(path, line, { width: 1440, height: 900 }));
    const m = (key) => median(runs.map((r) => r[key]));
    console.log(`| ${path} | ${(m("load") / 1000).toFixed(2)} s | ${(m("lcp") / 1000).toFixed(2)} s | ${MB(m("images"))} | ${m("count")} | ${MB(m("all"))} | ${line ? "–" : MB(m("scrolled"))} | ${Math.round(m("nodes"))} | ${MB(m("heap"))} | ${Math.round(m("rss") / 1e6)} MB |`);
  }
}
