// Real-browser check of the robot 404. Usage: node e2e/check.cjs [baseUrl] [shotDir]
const { chromium } = require(process.env.PW || "playwright");
const base = process.argv[2] || "http://localhost:4095";
const shots = process.argv[3] || "e2e-shots";
const fs = require("fs");
fs.mkdirSync(shots, { recursive: true });
const fails = [];
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) fails.push(msg); };

function watchErrors(page) {
  const errors = [];
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (/Failed to load resource/.test(m.text()) && m.location().url === page.url()) return; // the 404 status of the page itself
    errors.push(m.text() + " @ " + m.location().url);
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

(async () => {
  const browser = await chromium.launch();

  for (const vp of [{ name: "1366", width: 1366, height: 768 }, { name: "390", width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp, locale: "en-US" });
    const page = await ctx.newPage();
    const errors = watchErrors(page);

    for (const path of ["/ghost", "/deep/lost/page"]) {
      const res = await page.goto(base + path, { waitUntil: "load" });
      check(res.status() === 404, `${vp.name}: ${path} status ${res.status()}`);
    }
    await page.goto(base + "/about-us", { waitUntil: "load" });
    check((await page.locator("h1").textContent()).includes("This page doesn't exist."), `${vp.name}: plain explanation`);
    check(await page.getByRole("link", { name: "Home", exact: true }).first().isVisible(), `${vp.name}: Home visible`);
    check(await page.locator("#back").isVisible(), `${vp.name}: Back visible`);
    check(await page.locator("#bubble").getAttribute("aria-live") === "polite", `${vp.name}: bubble is a live region`);
    check((await page.locator("#speaker").textContent()) === "Bolt", `${vp.name}: Bolt speaks first`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${shots}/${vp.name}-1-bickering.png` });
    await page.waitForTimeout(600);
    check((await page.locator("#speaker").textContent()) === "Nib", `${vp.name}: Nib answers`);
    await page.waitForTimeout(1000);
    check((await page.locator("#line").textContent()).includes("/about-us"), `${vp.name}: Cog names the missing address`);
    await page.waitForFunction(() => document.getElementById("speaker").textContent === "Pip", null, { timeout: 4000 });
    check(true, `${vp.name}: Pip rolls in`);
    await page.waitForFunction(() => document.getElementById("scene").classList.contains("ready"), null, { timeout: 2500 });
    check(true, `${vp.name}: opening finishes within about 5 s`);
    await page.waitForTimeout(500);
    const pullBox = await page.locator("#pull").boundingBox();
    check(pullBox && pullBox.y + pullBox.height <= vp.height, `${vp.name}: curtain button on the first screen`);
    await page.screenshot({ path: `${shots}/${vp.name}-2-curtain-closed.png` });

    await page.keyboard.press("Enter");
    await page.waitForTimeout(1400);
    check(await page.locator("#scene").evaluate((n) => n.classList.contains("open")), `${vp.name}: Enter pulls the curtain`);
    check(await page.locator("#go").isVisible(), `${vp.name}: Home door link shown`);
    check(await page.locator("#maybe-link").getAttribute("href") === "/readme", `${vp.name}: /about-us guesses README`);
    check(await page.evaluate(() => document.activeElement.id) === "go", `${vp.name}: focus moves to the door link`);
    await page.screenshot({ path: `${shots}/${vp.name}-3-curtain-open.png` });

    await page.locator("#maybe-link").click();
    await page.waitForURL(base + "/readme", { timeout: 4000 });
    check(true, `${vp.name}: "Or maybe" zooms through and lands on /readme`);
    const back = await page.goto(base + "/projetcs", { waitUntil: "load" });
    check(back.status() === 404, `${vp.name}: typo page is 404`);
    await page.locator("#skip").click();
    check(await page.locator("#scene").evaluate((n) => n.classList.contains("ready")), `${vp.name}: Skip jumps to the curtain`);
    await page.locator("#pull").click();
    check(await page.locator("#maybe-link").getAttribute("href") === "/programs", `${vp.name}: /projetcs guesses PROGRAMS`);
    const [nav] = await Promise.all([page.waitForNavigation(), page.locator("#door").click()]);
    check(nav.status() === 200 && new URL(page.url()).pathname === "/", `${vp.name}: Home door lands on / with 200`);
    await page.waitForSelector("#pip svg");
    check((await page.locator("h1").textContent()).includes("Welcome to the workshop"), `${vp.name}: home page is the robot workshop`);
    for (const path of ["/readme", "/programs", "/letters"]) {
      const res = await page.goto(base + path, { waitUntil: "load" });
      const text = await page.locator("body").textContent();
      check(res.status() === 200 && !/museum|floppy|archive/i.test(text), `${vp.name}: ${path} is 200 and in the robot story`);
    }

    await page.goto(base + "/nope", { waitUntil: "load" });
    await page.locator("button.bot.cog").click();
    check(await page.locator("#speaker").textContent() === "Cog", `${vp.name}: tapping a robot makes it talk`);
    await page.locator("#sound").click();
    check(await page.locator("#sound").getAttribute("aria-pressed") === "true", `${vp.name}: sound toggle works (off by default)`);
    for (const [lang, word] of [["hi", "यह पेज मौजूद नहीं है।"], ["es", "Esta página no existe."], ["en", "This page doesn't exist."]]) {
      await page.locator("#lang").selectOption(lang);
      check(await page.evaluate(() => document.documentElement.lang) === lang && (await page.locator("h1").textContent()).includes(word), `${vp.name}: language ${lang}`);
    }
    check(errors.length === 0, `${vp.name}: console errors: ${errors.join(" | ") || "none"}`);
    await ctx.close();
  }

  const fresh = await browser.newContext();
  const fp = await fresh.newPage();
  await fp.goto(base + "/ghost", { waitUntil: "load" });
  check(await fp.locator("#back").isVisible(), "fresh tab: Back visible");
  await fp.locator("#back").click();
  await fp.waitForURL(base + "/");
  check(true, "fresh tab: Back goes home");
  await fresh.close();

  const rm = await browser.newContext({ reducedMotion: "reduce" });
  const p = await rm.newPage();
  const rmErrors = watchErrors(p);
  await p.goto(base + "/about-us", { waitUntil: "load" });
  await p.waitForTimeout(150);
  check(await p.locator("#scene").evaluate((n) => n.classList.contains("ready") && n.classList.contains("pip-in")), "reduced motion: Pip already at the curtain");
  check(await p.locator("#skip").isHidden(), "reduced motion: nothing to skip");
  const pipMove = await p.locator(".pip").evaluate((n) => getComputedStyle(n).transform);
  check(pipMove === "none", `reduced motion: Pip not moving (${pipMove})`);
  await p.locator("#pull").click();
  await p.locator("#go").click();
  await p.waitForURL(base + "/");
  check(true, "reduced motion: door is a plain link");
  check(rmErrors.length === 0, `reduced motion: console errors: ${rmErrors.join(" | ") || "none"}`);
  await rm.close();

  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : "\nALL PASSED");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
