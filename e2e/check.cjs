// Real-browser check: status, console errors, the story beats, the letter puzzle, keyboard, sound, languages,
// phone, gentle mode, reduced motion and a fresh tab.
// Usage: node e2e/check.cjs [baseUrl] [shotDir]
const { chromium } = require(process.env.PW || "playwright");
const fs = require("fs");
const base = process.argv[2] || "http://localhost:4040";
const shots = process.argv[3] || "e2e-shots";
fs.mkdirSync(shots, { recursive: true });
const fails = [];
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) fails.push(msg); };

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
  const browser = await chromium.launch();
  for (const vp of [{ name: "laptop", width: 1366, height: 860 }, { name: "phone", width: 360, height: 740 }]) {
    const ctx = await browser.newContext({ viewport: vp, locale: "en-US", hasTouch: vp.width < 600 });
    const page = await ctx.newPage();
    const errors = watch(page);

    const res = await page.goto(base + "/deep/lost/page", { waitUntil: "load" });
    check(res.status() === 404, `${vp.name}: nested missing route status ${res.status()}`);
    check((await page.locator(".plain").textContent()).includes("Error 404"), `${vp.name}: plain 404 explanation visible at once`);
    check(await page.getByRole("link", { name: "Go to the home page" }).isVisible(), `${vp.name}: home link visible`);
    check(await page.locator("#sound").isVisible() && await page.locator("#sound").getAttribute("aria-pressed") === "false", `${vp.name}: sound starts off with a visible button`);
    check(page.url().endsWith("/deep/lost/_age"), `${vp.name}: address bar loses the first letter (${page.url()})`);
    check((await page.title()).includes("/deep/lost/_age"), `${vp.name}: tab title shows the masked address`);
    check(await page.locator(".rules li").count() === 4, `${vp.name}: the four rules are on the note`);
    check((await page.locator(".credit").textContent()).includes("Antonis Mor"), `${vp.name}: legend and portrait credit in the footer`);
    check((await page.locator("#line").textContent()).includes("link that doesn't exist"), `${vp.name}: beat 1 tells what is happening`);
    check(await page.locator("#scene").getAttribute("data-stage") === "black", `${vp.name}: beat 1 starts in the dark`);
    check(await page.locator("#skip-intro").isVisible(), `${vp.name}: the story can be skipped`);
    check(await page.locator("#ask").isHidden(), `${vp.name}: letters wait until she arrives`);
    await page.screenshot({ path: `${shots}/${vp.name}-0-black.png` });
    await page.waitForSelector("#consent:not([hidden])", { timeout: 5000 });
    check(await page.evaluate(() => document.activeElement.id) === "consent-allow", `${vp.name}: the consent card offers camera and microphone first`);
    check((await page.locator("#consent").textContent()).includes("Nothing is recorded or sent"), `${vp.name}: the card says nothing leaves the device`);
    await page.locator("#consent-skip").click();
    await page.waitForTimeout(900);
    check(await page.locator("#scene").getAttribute("data-stage") === "room", `${vp.name}: beat 2 shows the washroom`);
    await page.waitForSelector("#act-wrap:not([hidden])", { timeout: 9000 });
    check(await page.evaluate(() => document.activeElement.id) === "act", `${vp.name}: focus moves to the glowing control`);
    check((await page.locator("#act-prompt").textContent()) === "Strike the match" && await page.locator("#act.await").isVisible(), `${vp.name}: "Strike the match" is highlighted`);
    await page.keyboard.press("Enter");
    check(await page.locator("#scene").getAttribute("data-stage") === "candle", `${vp.name}: striking the match lights the candle`);
    await page.waitForFunction(() => /1 of 3/.test(document.querySelector("#act-prompt").textContent), null, { timeout: 9000 });
    check(true, `${vp.name}: "Say her name" is highlighted after the legend`);
    await page.locator("#act").click();
    check((await page.locator("#chant").textContent()).startsWith("BLOODY MARY"), `${vp.name}: each press calls her name`);
    await page.locator("#act").click();
    await page.locator("#act").click();
    await page.waitForTimeout(2600);
    check(await page.locator("#scene").getAttribute("data-stage") === "her", `${vp.name}: she arrives after the third call`);
    check((await page.locator("#line").textContent()).includes("/_age"), `${vp.name}: she names the page she took`);
    check(await page.locator("#ask").isVisible(), `${vp.name}: the letters appear`);
    check((await page.locator("#type-prompt").textContent()) === "Type the missing letter" && await page.locator("#keys.await").isVisible(), `${vp.name}: the letters glow with "Type the missing letter"`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 0, `${vp.name}: no horizontal overflow (${overflow})`);
    await page.screenshot({ path: `${shots}/${vp.name}-1-her.png` });

    await page.locator("#keys button[data-key=M]").click();
    check((await page.locator("#line").textContent()).includes("MAGE"), `${vp.name}: wrong letter is read back as MAGE`);
    check(await page.locator("#story").isVisible() && (await page.locator("#story-line").textContent()).length > 20, `${vp.name}: someone who said it wrong speaks`);
    check(await page.locator("#cracks path").count() > 0, `${vp.name}: the glass cracks`);
    await page.locator("#keys button[data-key=M]").focus();
    await page.keyboard.press("ArrowRight");
    check(await page.evaluate(() => document.activeElement.dataset.key) === "N", `${vp.name}: arrow keys move inside the keypad`);
    await page.screenshot({ path: `${shots}/${vp.name}-2-wrong.png` });

    await page.keyboard.press("p");
    check(await page.locator("#cta").isVisible(), `${vp.name}: right letter shows the way out`);
    check(await page.locator("#cta-link").getAttribute("href") === "/", `${vp.name}: /deep/lost/page goes to the home page`);
    check(await page.evaluate(() => document.activeElement.id) === "cta-link", `${vp.name}: focus moves to the way out`);
    check((await page.locator("#go-prompt").textContent()).includes("Home") && await page.locator("#cta-link.await").isVisible(), `${vp.name}: the way out glows with "Go to …"`);
    check(page.url().endsWith("/deep/lost/page"), `${vp.name}: right letter restores the address bar`);
    check(await page.locator("#ghost-name").textContent() === "PAGE", `${vp.name}: the name is whole again`);
    await page.waitForTimeout(3000);
    check((await page.locator("#reveal-name").textContent()) === "Home", `${vp.name}: the mirror shows the real page`);
    await page.screenshot({ path: `${shots}/${vp.name}-3-found.png` });

    await page.goto(base + "/about-us", { waitUntil: "load" });
    check(await page.locator("#wall-list a[href=\"/deep/lost/page\"]").isVisible(), `${vp.name}: earlier lost address is listed`);
    check((await page.locator("#book-count").textContent()).includes("1 of 12"), `${vp.name}: the list remembers who spoke`);
    await page.keyboard.press("z");
    check(await page.locator("#ask").isVisible(), `${vp.name}: a key press skips the story`);
    await page.keyboard.press("a");
    check(await page.locator("#cta-link").getAttribute("href") === "/study", `${vp.name}: /about-us leads to the Study`);
    await page.keyboard.press("?");
    check((await page.locator("#speaker").textContent()) === "The caretaker", `${vp.name}: ? finds the secret`);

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

    await page.locator("#gentle").click();
    check(await page.locator("#gentle").getAttribute("aria-pressed") === "true", `${vp.name}: gentle mode turns on`);
    await page.goto(base + "/projetcs", { waitUntil: "load" });
    check(await page.locator("#gentle").getAttribute("aria-pressed") === "true", `${vp.name}: gentle mode is remembered`);
    check(await page.locator("#consent").isVisible(), `${vp.name}: gentle mode still offers the camera and microphone card`);
    await page.locator("#consent-skip").click();
    check(await page.locator("#ask").isVisible() && await page.locator("#skip-intro").isHidden(), `${vp.name}: gentle mode then goes straight to the letters`);
    check((await page.locator("#guess").textContent()).includes("Workshop"), `${vp.name}: top bar guesses the Workshop for /projetcs`);
    await page.locator("#gentle").click();
    await page.getByRole("link", { name: "Go to the home page" }).first().click();
    await page.waitForURL(base + "/");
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
  await rp.goto(base + "/x-files", { waitUntil: "load" });
  check(await rp.locator("#consent").isVisible(), "reduced motion: the camera and microphone card is still offered");
  await rp.locator("#consent-skip").click();
  check(await rp.locator("#ask").isVisible(), "reduced motion: the story is skipped, letters shown");
  check(await rp.evaluate(() => getComputedStyle(document.querySelector(".slot")).animationName) === "none", "reduced motion: no blinking slot");
  check(await rp.evaluate(() => getComputedStyle(document.querySelector(".her")).transitionDuration.startsWith("4s")), "reduced motion: she fades in slowly");
  await rp.keyboard.press("x");
  check(await rp.locator("#cta").isVisible(), "reduced motion: puzzle still works");
  check(rmErrors.length === 0, `reduced motion: console errors: ${rmErrors.join(" | ") || "none"}`);
  await rm.close();

  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : "\nALL PASSED");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
