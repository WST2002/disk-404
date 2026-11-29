// Real-browser check: status, console errors, tuning, holding, keyboard, touch, languages, reduced motion.
// Usage: node e2e/check.cjs [baseUrl] [shotDir]
const { chromium } = require(process.env.PW || "playwright");
const base = process.argv[2] || "http://localhost:4040";
const shots = process.argv[3] || "e2e-shots";
const fs = require("fs");
fs.mkdirSync(shots, { recursive: true });
const fails = [];
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) fails.push(msg); };
const khz = (text) => Number(String(text).replace(/[^0-9]/g, ""));

async function readout(page) { return khz(await page.locator("#readout").textContent()); }
async function target(page) { return khz(await page.locator("#how strong").textContent()); }
async function tuneTo(page, f) {
  await page.evaluate((f) => { const d = document.getElementById("dial"); d.value = String(f); d.dispatchEvent(new Event("input")); }, f);
}

// Holds the Listen button with a mouse, a finger (touch) or the Space key for ms milliseconds.
async function hold(page, ctx, how, ms) {
  const button = page.locator("#hold");
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (how === "touch") {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await page.waitForTimeout(ms);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  } else if (how === "key") {
    await page.keyboard.down(" ");
    await page.waitForTimeout(ms);
    await page.keyboard.up(" ");
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(ms);
    await page.mouse.up();
  }
  await page.waitForTimeout(400);
}

(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ name: "laptop", width: 1366, height: 860, touch: false }, { name: "phone", width: 360, height: 740, touch: true }]) {
    const ctx = await browser.newContext({ viewport: vp, locale: "en-US", hasTouch: vp.touch });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => { if (m.type() !== "error") return; const u = m.location().url; if (/Failed to load resource/.test(m.text()) && u === page.url()) return; errors.push(m.text() + " @ " + u); });
    page.on("pageerror", (e) => errors.push(e.message));

    const path = vp.name === "laptop" ? "/about-us" : "/deep/lost/page";
    const res = await page.goto(base + path, { waitUntil: "networkidle" });
    check(res.status() === 404, `${vp.name}: ${path} status ${res.status()}`);
    check((await page.locator("h1").textContent()).includes("error 404"), `${vp.name}: plain explanation in the heading`);
    check(await page.getByRole("link", { name: "Go to the home page" }).isVisible(), `${vp.name}: home link visible`);
    check(await page.locator("#back").isHidden(), `${vp.name}: Back hidden in a fresh tab with no history`);
    check(await page.locator("#sound").getAttribute("aria-pressed") === "false", `${vp.name}: sound starts off`);
    check((await page.locator("#caption").textContent()).includes(vp.name === "laptop" ? "about us" : "page"), `${vp.name}: caption names the lost page from the start`);
    const lost = await target(page);
    check(lost >= 531 && lost <= 1602 && (await readout(page)) !== lost, `${vp.name}: lost page on ${lost} kHz, dial starts elsewhere`);
    check(await page.locator("#dial").getAttribute("aria-valuetext") !== null, `${vp.name}: dial has a spoken value`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 0, `${vp.name}: no horizontal scroll (${overflow})`);
    await page.screenshot({ path: `${shots}/${vp.name}-1-first.png` });

    if (vp.name === "laptop") {
      check((await page.locator("#guess").textContent()).includes("About the station"), "laptop: top bar guesses About for /about-us");
      await page.locator("#dial").focus();
      await page.keyboard.press("Home");
      check(await readout(page) === 531, "laptop: Home key turns the dial to the bottom of the band");
      for (let f = 531; f < lost; f += 9) await page.keyboard.press("ArrowRight");
      check(await readout(page) === lost, `laptop: arrow keys tune to ${lost} kHz`);
      check((await page.locator("#status").textContent()).includes("Signal found"), "laptop: status says signal found");
      await hold(page, ctx, "key", 900);
      check((await page.locator("#status").textContent()).includes("too early"), "laptop: letting go early slips back into static");
      await page.keyboard.down(" ");
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${shots}/laptop-2-hold.png` });
      await page.waitForTimeout(1800);
      await page.keyboard.up(" ");
      await page.waitForTimeout(400);
    } else {
      const glass = await page.locator("#glass").boundingBox();
      await page.locator("#glass").scrollIntoViewIfNeeded();
      const g = await page.locator("#glass").boundingBox();
      const xFor = (f) => g.x + 14 + (g.width - 28) * ((f - 531) / 1071);
      const cdp = await ctx.newCDPSession(page);
      const y = g.y + g.height / 2;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: xFor(await readout(page)), y }] });
      for (const f of [lost - 200, lost - 80, lost + 18]) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: xFor(f), y }] });
        await page.waitForTimeout(60);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
      await page.waitForTimeout(700);
      check(await readout(page) === lost, `phone: dragging the dial near ${lost} kHz pulls the needle onto it (now ${await readout(page)}, glass ${Math.round(glass.width)} px)`);
      await page.locator("#hold").scrollIntoViewIfNeeded();
      const box = await page.locator("#hold").boundingBox();
      const touch = await ctx.newCDPSession(page);
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${shots}/phone-2-hold.png` });
      await page.waitForTimeout(1800);
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await touch.detach();
      await page.waitForTimeout(400);
    }

    check((await page.locator("#status").textContent()).includes("locked"), `${vp.name}: holding 3 s locks the signal`);
    const answer = await page.locator("#answer a").getAttribute("href");
    check(answer === (vp.name === "laptop" ? "/about" : "/"), `${vp.name}: answer link goes to ${answer}`);
    const caption = await page.locator("#caption-text").textContent();
    check(caption.includes(vp.name === "laptop" ? "moved to About the station" : "isn't on the air"), `${vp.name}: caption tells where the page went`);
    const extra = await page.locator("#extra").textContent();
    check(/Another voice/.test(extra) && await page.locator("#marks .mark.voice").count() === 1, `${vp.name}: a second voice cuts in with a mark on the dial`);
    await page.screenshot({ path: `${shots}/${vp.name}-3-locked.png`, fullPage: true });

    const voice = khz(extra.match(/\d[\d,]*\s*kHz/)[0]);
    await tuneTo(page, voice);
    await hold(page, ctx, vp.name === "phone" ? "touch" : "mouse", 3300);
    check((await page.locator("#speaker").textContent()).includes("Voice"), `${vp.name}: second voice speaks on ${voice} kHz`);
    check((await page.locator("#voices-count").textContent()).includes("1 of 12"), `${vp.name}: voices counter shows 1 of 12`);
    await page.screenshot({ path: `${shots}/${vp.name}-4-second-voice.png`, fullPage: true });

    await tuneTo(page, 1404);
    await page.evaluate(() => document.getElementById("hold").click());
    await page.waitForTimeout(300);
    check((await page.locator("#speaker").textContent()).includes("The station itself"), `${vp.name}: secret voice on 1404 kHz (screen-reader click works too)`);

    await page.goto(base + "/second/lost", { waitUntil: "networkidle" });
    check(await page.locator(`#missed-list a[href="${path}"]`).isVisible(), `${vp.name}: missed calls list the earlier lost address`);
    check(await page.locator("#voices li").count() >= 1, `${vp.name}: heard voices are remembered`);

    await page.locator("#lang").selectOption("hi");
    check(await page.evaluate(() => document.documentElement.lang) === "hi", `${vp.name}: Hindi sets lang`);
    check((await page.locator("h1").textContent()).includes("त्रुटि 404"), `${vp.name}: Hindi heading`);
    await page.screenshot({ path: `${shots}/${vp.name}-5-hindi.png` });
    await page.locator("#lang").selectOption("es");
    check((await page.locator("h1").textContent()).includes("error 404"), `${vp.name}: Spanish heading`);
    await page.locator("#lang").selectOption("en");

    await page.locator("#sound").click();
    check(await page.locator("#sound").getAttribute("aria-pressed") === "true", `${vp.name}: sound turns on with the button`);
    await page.locator("#sound").click();

    await page.goto(base + "/", { waitUntil: "networkidle" });
    await page.locator("footer a[href=\"/deep/lost/page\"]").click();
    await page.waitForLoadState("networkidle");
    check(await page.locator("#back").isVisible(), `${vp.name}: Back visible with same-site history`);
    await page.locator("#back").click();
    await page.waitForURL(base + "/");
    check(true, `${vp.name}: Back returns to the previous page`);

    check(errors.length === 0, `${vp.name}: console errors: ${errors.join(" | ") || "none"}`);
    await ctx.close();
  }

  const rm = await browser.newContext({ reducedMotion: "reduce" });
  const p = await rm.newPage();
  await p.goto(base + "/x", { waitUntil: "networkidle" });
  const anim = await p.evaluate(() => getComputedStyle(document.querySelector(".static")).animationName);
  check(anim === "none", `reduced motion: static animation ${anim}`);
  check((await p.locator("#hold").textContent()).trim() === "Listen", "reduced motion: the button is a single press");
  await tuneTo(p, await target(p));
  await p.locator("#hold").click();
  await p.waitForTimeout(200);
  check((await p.locator("#status").textContent()).includes("locked"), "reduced motion: one press locks the signal");
  await rm.close();

  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : "\nALL PASSED");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
