// Camera and microphone: asked for once, right after load, with the explanation strip on screen (not if gentle mode
// was chosen before); with a fake camera and microphone the mirror shows the camera and the voice meter listens; Mic off and Camera off stop them; the right
// letter stops the camera; a refusal or a missing camera falls back to the photo mirror and tap mode.
// Usage: node e2e/media.cjs [baseUrl] [shotDir]
const { chromium } = require(process.env.PW || "playwright");
const base = process.argv[2] || "http://localhost:4040";
const out = process.argv[3];
(async () => {
  let fails = 0;
  const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) fails++; };
  const b = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    const ctx = await b.newContext({ viewport: vp, permissions: ["camera", "microphone"] });
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
    await p.addInitScript(() => {
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      window.asked = 0;
      navigator.mediaDevices.getUserMedia = (c) => { window.asked++; return real(c); };
    });
    await p.goto(base + "/about-us");
    await p.waitForFunction(() => document.querySelector("#scene").classList.contains("camera"), null, { timeout: 5000 });
    check(await p.evaluate(() => window.asked) === 1, `${vp.width}: one request for both, right after load`);
    check((await p.locator("#consent").textContent()).includes("Nothing is recorded or sent"), `${vp.width}: the strip explains why`);
    check(await p.locator("#cam-toggle").getAttribute("aria-pressed") === "true", `${vp.width}: Camera off is visible while the camera is on`);
    await p.waitForSelector("#act-wrap:not([hidden])", { timeout: 9000 });
    await p.keyboard.press("Enter");
    await p.waitForFunction(() => /of 3/.test(document.querySelector("#act-prompt").textContent) && !document.querySelector("#act-wrap").hidden, null, { timeout: 9000 });
    check(await p.locator("#mic-meter").isVisible() && (await p.locator("#cam-text").textContent()) === "Camera and mic off", `${vp.width}: the voice meter shows while listening, and the top bar offers Camera and mic off`);
    check((await p.locator("#act-prompt").textContent()).startsWith("Say it out loud"), `${vp.width}: the prompt asks to say it out loud`);
    if (out) await p.screenshot({ path: `${out}/media-${vp.width}-listening.png` });
    for (let i = 0; i < 3 && await p.locator("#ask").isHidden(); i++) await p.locator("#act").click({ timeout: 2000 }).catch(() => null);
    await p.waitForSelector("#ask:not([hidden])", { timeout: 6000 });
    check(await p.locator("#mic-meter").isHidden(), `${vp.width}: the microphone stops after the third call`);
    await p.waitForTimeout(800);
    if (out) await p.screenshot({ path: `${out}/media-${vp.width}-her.png` });
    await p.keyboard.press("m");
    await p.waitForTimeout(500);
    check(await p.locator("#cracks path").count() > 0 && await p.locator("#story").isVisible(), `${vp.width}: a wrong letter cracks the glass over the camera`);
    if (out) await p.screenshot({ path: `${out}/media-${vp.width}-wrong.png` });
    await p.locator("#cam-toggle").click();
    check(await p.evaluate(() => document.querySelector("#cam").srcObject === null && !document.querySelector("#scene").classList.contains("camera")), `${vp.width}: Camera off stops it`);
    await p.locator("#cam-toggle").click();
    await p.waitForFunction(() => document.querySelector("#scene").classList.contains("camera"), null, { timeout: 5000 });
    await p.keyboard.press("a");
    check(await p.evaluate(() => document.querySelector("#cam").srcObject === null), `${vp.width}: the right letter stops the camera`);
    check(!errs.length, `${vp.width}: no console errors ${errs.join(" | ")}`);
    await ctx.close();
  }
  const fallbacks = [
    ["refused", () => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("denied", "NotAllowedError")); }],
    ["no camera", () => { Object.defineProperty(navigator, "mediaDevices", { value: undefined }); }],
  ];
  for (const [name, script] of fallbacks) {
    const ctx = await b.newContext();
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    await p.addInitScript(script);
    await p.goto(base + "/about-us");
    await p.waitForTimeout(1200);
    check(await p.evaluate(() => !document.querySelector("#scene").classList.contains("camera") && document.querySelector("#cam").hidden), `${name}: falls back to the photo mirror and tap mode`);
    await p.keyboard.press("z");
    await p.keyboard.press("a");
    check(await p.locator("#cta").isVisible() && !errs.length, `${name}: the page still works ${errs.join(" | ")}`);
    await ctx.close();
  }
  const gentle = await b.newContext();
  await gentle.addInitScript(() => localStorage.setItem("mirror.gentle", "1"));
  const gp = await gentle.newPage();
  await gp.addInitScript(() => {
    window.asked = 0;
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (c) => { window.asked++; return real(c); };
  });
  await gp.goto(base + "/about-us");
  await gp.waitForTimeout(1500);
  check(await gp.evaluate(() => window.asked) === 0, "gentle mode chosen before: nothing is asked for");
  await gentle.close();
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
})();
