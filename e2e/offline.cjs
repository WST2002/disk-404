// Visit once online, then go offline: a new missing address must still show the Lantern House page.
const { chromium } = require(process.env.PW || "playwright");
const base = process.argv[2] || "http://localhost:4040";
(async () => {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const res = await page.goto(base + "/first/visit", { waitUntil: "networkidle" });
  console.log("online status", res.status());
  console.log("sw ready", await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 8000))])));
  await page.reload({ waitUntil: "networkidle" });
  const again = await page.goto(base + "/second/visit", { waitUntil: "networkidle" });
  console.log(again.status() === 404 ? "PASS status stays 404 with service worker" : "FAIL status with service worker " + again.status());
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await ctx.setOffline(true);
  await page.goto(base + "/offline/ghost", { waitUntil: "load" }).catch((e) => console.log("nav err", e.message));
  const masked = await page.locator("#ghost-name").textContent().catch(() => null);
  console.log(masked === "_HOST" ? "PASS offline page shows _HOST" : "FAIL offline shows " + masked);
  await page.waitForSelector("body.three, body.flat", { timeout: 15000 }).catch(() => null);
  console.log((await page.evaluate(() => document.body.className)).includes("three") ? "PASS 3D hallway works offline" : "FAIL 3D hallway offline");
  console.log(errs.length ? "FAIL errors " + errs.join(" | ") : "PASS no page errors offline");
  await browser.close();
  process.exit(masked === "_HOST" && !errs.length ? 0 : 1);
})();
