// Real-browser check: status, console errors, interaction, keyboard, mobile. Usage: node e2e/check.cjs [baseUrl] [shotDir]
const { chromium } = require(process.env.PW || "playwright");
const base = process.argv[2] || "http://localhost:4040";
const shots = process.argv[3] || "e2e-shots";
const fs = require("fs");
fs.mkdirSync(shots, { recursive: true });
const fails = [];
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) fails.push(msg); };

(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ name: "laptop", width: 1366, height: 860 }, { name: "phone", width: 360, height: 740 }]) {
    const ctx = await browser.newContext({ viewport: vp, locale: "en-US" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => { if (m.type() !== "error") return; const u = m.location().url; if (/Failed to load resource/.test(m.text()) && u === page.url()) return; errors.push(m.text() + " @ " + u); });
    page.on("pageerror", (e) => errors.push(e.message));

    const res = await page.goto(base + "/deep/lost/page", { waitUntil: "networkidle" });
    check(res.status() === 404, `${vp.name}: nested missing route status ${res.status()}`);
    check(await page.locator("#file-masked").textContent() === "?AGE", `${vp.name}: shows ?AGE`);
    await page.waitForFunction(() => location.pathname === "/deep/lost/_age", null, { timeout: 3000 }).catch(() => {});
    check(new URL(page.url()).pathname === "/deep/lost/_age", `${vp.name}: address bar loses the letter too (${new URL(page.url()).pathname})`);
    check((await page.title()).startsWith("?AGE.HTM"), `${vp.name}: tab title is the masked name (${await page.title()})`);
    check(await page.getByRole("link", { name: "Go to the home page" }).isVisible(), `${vp.name}: home link visible`);
    console.log(`INFO ${vp.name}: history.length=${await page.evaluate(() => history.length)} (Playwright tab starts at about:blank)`);
    const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll("main *")].map((n) => n.getBoundingClientRect().right - document.querySelector("main").getBoundingClientRect().right)));
    check(overflow <= 0, `${vp.name}: no horizontal overflow (${overflow})`);
    await page.screenshot({ path: `${shots}/${vp.name}-1-start.png`, fullPage: true });

    await page.locator("#keys button[data-key=M]").click();
    await page.waitForTimeout(800);
    check((await page.locator("#out").textContent()).includes("MAGE.HTM"), `${vp.name}: wrong letter recovers MAGE.HTM`);
    check(await page.locator("#menu").isVisible(), `${vp.name}: menu visible`);
    await page.locator("#keys button[data-key=M]").focus();
    await page.keyboard.press("ArrowRight");
    check(await page.evaluate(() => document.activeElement.dataset.key) === "N", `${vp.name}: arrow keys move inside keypad`);
    await page.screenshot({ path: `${shots}/${vp.name}-2-wrong.png`, fullPage: true });

    await page.locator("#first-char").fill("");
    await page.locator("#first-char").type("p");
    await page.waitForTimeout(900);
    const out = await page.locator("#out").textContent();
    check(out.includes("PAGE.HTM restored"), `${vp.name}: right letter restores PAGE.HTM`);
    check(new URL(page.url()).pathname === "/deep/lost/page", `${vp.name}: right letter restores the real address (${new URL(page.url()).pathname})`);
    check((await page.title()).startsWith("PAGE.HTM"), `${vp.name}: tab title is restored`);
    check(await page.evaluate(() => document.activeElement.id) === "go-there", `${vp.name}: focus moves to the Go there button`);
    const shift = await page.evaluate(() => document.querySelector("main").scrollLeft);
    check(shift === 0, `${vp.name}: screen not shifted sideways (${shift})`);
    await page.screenshot({ path: `${shots}/${vp.name}-3-found.png`, fullPage: true });

    await page.goto(base + "/about-us", { waitUntil: "networkidle" });
    check(await page.locator("#chkdsk-list a[href=\"/deep/lost/page\"]").isVisible(), `${vp.name}: earlier visits offer the earlier lost address`);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${shots}/${vp.name}-5-chkdsk.png`, fullPage: true });
    await page.locator("#first-char").type("a");
    await page.waitForTimeout(500);
    check(await page.locator(".moved a").getAttribute("href") === "/readme", `${vp.name}: /about-us suggests /readme`);

    await page.keyboard.press("r");
    check(await page.evaluate(() => document.activeElement.id) === "first-char", `${vp.name}: R key = Retry, focus back on input`);
    await page.locator("#lang").selectOption("hi");
    check(await page.evaluate(() => document.documentElement.lang) === "hi", `${vp.name}: Hindi switch sets lang`);
    await page.screenshot({ path: `${shots}/${vp.name}-4-hindi.png`, fullPage: true });
    await page.locator("#lang").selectOption("en");

    await page.goto(base + "/projetcs", { waitUntil: "networkidle" });
    check((await page.locator("#guess").textContent()).includes("PROGRAMS"), `${vp.name}: top bar guesses PROGRAMS for /projetcs`);
    await page.locator("#keys button[data-key=Z]").click();
    await page.keyboard.press("1");
    await page.waitForURL(base + "/");
    check(true, `${vp.name}: key 1 jumps home even after a wrong letter`);
    await page.locator("footer a[href=\"/deep/lost/page\"]").click();
    await page.waitForLoadState("networkidle");
    check(await page.locator("#back").isVisible(), `${vp.name}: back visible with history`);
    await page.locator("#back").click();
    await page.waitForURL(base + "/");
    check(true, `${vp.name}: back returns to previous page`);

    check(errors.length === 0, `${vp.name}: console errors: ${errors.join(" | ") || "none"}`);
    await ctx.close();
  }

  const fresh = await browser.newContext();
  const fp = await fresh.newPage();
  await fp.goto(base + "/ghost", { waitUntil: "load" });
  check(await fp.locator("#back").isVisible(), "fresh tab: Back visible with zero history");
  await fp.locator("#back").click();
  await fp.waitForURL(base + "/");
  check(true, "fresh tab: Back goes home with zero history");
  await fresh.close();

  const rm = await browser.newContext({ reducedMotion: "reduce" });
  const p = await rm.newPage();
  await p.goto(base + "/x", { waitUntil: "networkidle" });
  const anim = await p.evaluate(() => getComputedStyle(document.querySelector(".caret")).animationName);
  check(anim === "none", `reduced motion: caret animation ${anim}`);
  await rm.close();

  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : "\nALL PASSED");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
