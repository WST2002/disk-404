// Real-browser check: status, console errors, the letter puzzle, keyboard, sound, languages, phone, reduced motion, no WebGL.
// Usage: node e2e/check.cjs [baseUrl] [shotDir]
const { chromium } = require(process.env.PW || "playwright");
const fs = require("fs");
const base = process.argv[2] || "http://localhost:4040";
const shots = process.argv[3] || "e2e-shots";
fs.mkdirSync(shots, { recursive: true });
const GL = process.platform === "win32" ? ["--use-angle=d3d11"] : ["--use-angle=gl", "--ignore-gpu-blocklist"];
const fails = [];
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) fails.push(msg); };
// The 3D hallway starts on the first input, like a real visitor moving the mouse.
const ready = async (page) => {
  await page.mouse.move(200, 300);
  await page.waitForSelector("body.three, body.flat", { timeout: 15000 });
};

function watch(page) {
  const errors = [];
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (/Failed to load resource/.test(m.text()) && m.location().url === page.url()) return;
    errors.push(m.text() + " @ " + m.location().url);
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

(async () => {
  const browser = await chromium.launch({ args: GL });
  for (const vp of [{ name: "laptop", width: 1366, height: 860 }, { name: "phone", width: 360, height: 740 }]) {
    const ctx = await browser.newContext({ viewport: vp, locale: "en-US" });
    const page = await ctx.newPage();
    const errors = watch(page);

    const res = await page.goto(base + "/deep/lost/page", { waitUntil: "load" });
    check(res.status() === 404, `${vp.name}: nested missing route status ${res.status()}`);
    check((await page.locator(".plain").textContent()).includes("Error 404"), `${vp.name}: plain 404 explanation visible at once`);
    check(await page.getByRole("link", { name: "Go to the home page" }).isVisible(), `${vp.name}: home link visible`);
    check(await page.locator("#ghost-name").textContent() === "_AGE", `${vp.name}: ghost is missing its first letter (_AGE)`);
    check(page.url().endsWith("/deep/lost/_age"), `${vp.name}: address bar loses the first letter (${page.url()})`);
    check((await page.title()).includes("/deep/lost/_age"), `${vp.name}: tab title shows the masked address`);
    check(await page.locator(".rules li").count() === 4, `${vp.name}: the lane's four rules are on the notice board`);
    check((await page.locator(".credit").textContent()).includes("Inspired by the Bloody Mary legend"), `${vp.name}: legend credit line in the footer`);
    check(await page.locator("#say-name").isVisible(), `${vp.name}: the ritual asks to say her name first`);
    await page.locator("#say-name").click();
    await page.waitForTimeout(1200);
    check((await page.locator("#chant").textContent()).startsWith("BLOODY MARY"), `${vp.name}: the chant counts her name`);
    await page.waitForTimeout(2200);
    check(await page.locator("#ritual").isHidden() && (await page.locator("#line").textContent()).includes("backwards"), `${vp.name}: after three calls the stolen name is shown`);
    await page.locator("#gentle").click();
    check(await page.locator("#gentle").getAttribute("aria-pressed") === "true", `${vp.name}: gentle mode turns on`);
    await page.reload({ waitUntil: "load" });
    check(await page.locator("#gentle").getAttribute("aria-pressed") === "true", `${vp.name}: gentle mode is remembered`);
    await page.locator("#gentle").click();
    await ready(page);
    const mode = await page.evaluate(() => (document.body.classList.contains("three") ? "3D" : "flat (no GPU)"));
    check(mode === "3D" || process.env.ALLOW_FLAT, `${vp.name}: hallway mode ${mode}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 0, `${vp.name}: no horizontal overflow (${overflow})`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${shots}/${vp.name}-1-start.png` });

    await page.locator("#keys button[data-key=M]").click();
    check((await page.locator("#line").textContent()).includes("MAGE"), `${vp.name}: wrong letter is read back as MAGE`);
    check(await page.locator("#story").isVisible() && (await page.locator("#story-line").textContent()).length > 20, `${vp.name}: a story ghost appears`);
    await page.locator("#keys button[data-key=M]").focus();
    await page.keyboard.press("ArrowRight");
    check(await page.evaluate(() => document.activeElement.dataset.key) === "N", `${vp.name}: arrow keys move inside the keypad`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${shots}/${vp.name}-2-wrong.png` });

    await page.keyboard.press("p");
    check(await page.locator("#cta").isVisible(), `${vp.name}: right letter shows the way home`);
    check(await page.locator("#cta-link").getAttribute("href") === "/", `${vp.name}: /deep/lost/page goes to the front hall`);
    check(await page.evaluate(() => document.activeElement.id) === "cta-link", `${vp.name}: focus moves to the way home`);
    check(page.url().endsWith("/deep/lost/page"), `${vp.name}: right letter restores the address bar`);
    check(await page.locator("#ghost-name").textContent() === "PAGE", `${vp.name}: ghost name is whole again`);
    await page.waitForTimeout(5000);
    await page.screenshot({ path: `${shots}/${vp.name}-3-found.png` });

    await page.goto(base + "/about-us", { waitUntil: "load" });
    check(await page.locator("#wall-list a[href=\"/deep/lost/page\"]").isVisible(), `${vp.name}: earlier lost address is scratched on the wall`);
    check((await page.locator("#book-count").textContent()).includes("1 of 12"), `${vp.name}: ghost book remembers the story ghost`);
    await page.locator("#skip-ritual").click();
    await page.keyboard.press("a");
    check(await page.locator("#cta-link").getAttribute("href") === "/study", `${vp.name}: /about-us leads to the Study`);
    await page.keyboard.press("?");
    check((await page.locator("#speaker").textContent()) === "The caretaker", `${vp.name}: ? finds the secret reflection`);

    await page.locator("#sound").click();
    check(await page.locator("#sound").getAttribute("aria-pressed") === "true", `${vp.name}: sound turns on only when pressed`);
    await page.waitForTimeout(300);
    check((await page.locator("#sfx").textContent()).length > 3, `${vp.name}: sounds have captions`);
    await page.locator("#sound").click();

    await page.locator("#lang").selectOption("hi");
    check(await page.evaluate(() => document.documentElement.lang) === "hi", `${vp.name}: Hindi switch sets lang`);
    check((await page.locator(".plain").textContent()).includes("404"), `${vp.name}: Hindi text shown`);
    await page.screenshot({ path: `${shots}/${vp.name}-4-hindi.png` });
    await page.locator("#lang").selectOption("es");
    check((await page.locator(".plain").textContent()).startsWith("Error 404: no hay"), `${vp.name}: Spanish text shown`);
    await page.locator("#lang").selectOption("en");

    await page.goto(base + "/projetcs", { waitUntil: "load" });
    check((await page.locator("#guess").textContent()).includes("Workshop"), `${vp.name}: top bar guesses the Workshop for /projetcs`);
    await page.keyboard.press("1");
    await page.waitForURL(base + "/");
    check(true, `${vp.name}: key 1 goes to the front hall`);
    await page.locator(".try a[href=\"/deep/lost/page\"]").click();
    await page.waitForLoadState("load");
    check(await page.locator("#back").isVisible(), `${vp.name}: back visible with same-site history`);
    await page.locator("#back").click();
    await page.waitForURL(base + "/");
    check(true, `${vp.name}: back returns to the previous page`);

    check(errors.length === 0, `${vp.name}: console errors: ${errors.join(" | ") || "none"}`);
    await ctx.close();
  }

  const fresh = await browser.newContext();
  const fp = await fresh.newPage();
  await fp.goto(base + "/ghost", { waitUntil: "load" });
  check(await fp.locator("#back").isHidden(), "fresh tab: no Back button without history");
  await fp.getByRole("link", { name: "Go to the home page" }).click();
  await fp.waitForURL(base + "/");
  check(true, "fresh tab: home link works with zero history");
  await fresh.close();

  const rm = await browser.newContext({ reducedMotion: "reduce" });
  const rp = await rm.newPage();
  const rmErrors = watch(rp);
  await rp.goto(base + "/x", { waitUntil: "load" });
  await ready(rp);
  check(await rp.evaluate(() => getComputedStyle(document.querySelector(".slot")).animationName) === "none", "reduced motion: no blinking slot");
  check(await rp.evaluate(() => getComputedStyle(document.querySelector(".veil")).animationName) === "none", "reduced motion: no fade from black");
  await rp.keyboard.press("x");
  check(await rp.locator("#cta").isVisible(), "reduced motion: puzzle still works");
  check(rmErrors.length === 0, `reduced motion: console errors: ${rmErrors.join(" | ") || "none"}`);
  await rm.close();

  const flat = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await flat.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return /webgl/.test(type) ? null : original.call(this, type, ...rest);
    };
  });
  const np = await flat.newPage();
  const flatErrors = watch(np);
  await np.goto(base + "/blgo", { waitUntil: "load" });
  await ready(np);
  check(await np.evaluate(() => document.body.classList.contains("flat")), "no WebGL: falls back to the flat hallway");
  check(await np.locator("#ghost2d").isVisible(), "no WebGL: the letter ghost is drawn in HTML");
  await np.locator("#skip-ritual").click();
  await np.locator("#keys button[data-key=B]").click();
  check(await np.locator("#cta-link").getAttribute("href") === "/letters", "no WebGL: /blgo leads to the Letter Room");
  await np.waitForTimeout(2800);
  await np.screenshot({ path: `${shots}/flat-found.png` });
  check(flatErrors.length === 0, `no WebGL: console errors: ${flatErrors.join(" | ") || "none"}`);
  await flat.close();

  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : "\nALL PASSED");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
