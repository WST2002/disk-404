// Every common screen size × 3 languages × 404 + home: no sideways scroll, nothing sticking out, the mirror inside the
// screen, and on upright phones the first row of letters on the first screen once she has arrived.
const { chromium } = require(process.env.PW || "playwright");
const base = process.argv[2] || "http://localhost:4040";
const shots = process.argv[3];
const sizes = [[320, 640], [360, 740], [375, 667], [390, 844], [414, 896], [740, 360], [844, 390], [768, 1024], [1024, 768], [1024, 1366], [1280, 800], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]];
(async () => {
  const b = await chromium.launch();
  let fails = 0;
  for (const [w, h] of sizes) {
    for (const lang of ["en", "hi", "es"]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: lang });
      const p = await ctx.newPage();
      for (const path of ["/deep/lost/page", "/"]) {
        let keysOnScreen = true;
        await p.goto(base + path, { waitUntil: "load" });
        if (path !== "/") {
          await p.keyboard.press("z");
          await p.waitForTimeout(300);
          keysOnScreen = await p.evaluate(() => document.querySelector("#keys button").getBoundingClientRect().bottom <= innerHeight);
          await p.locator("#keys button[data-key=P]").click();
          await p.waitForTimeout(600);
        }
        const r = await p.evaluate(() => {
          const vw = document.documentElement.clientWidth;
          const sticking = [...document.querySelectorAll("body *")].filter((n) => {
            const box = n.getBoundingClientRect();
            return box.width > 0 && (box.right > vw + 1 || box.left < -1) && !n.closest(".skip");
          }).map((n) => n.tagName + "." + n.className).slice(0, 3);
          const m = document.querySelector("#mirror")?.getBoundingClientRect();
          const mirrorIn = !m || (m.left >= -1 && m.right <= vw + 1 && m.height >= 120);
          return { scroll: document.documentElement.scrollWidth - vw, sticking, mirrorIn };
        });
        const homeVisible = path === "/" || await p.locator("a[href='/']").first().isVisible();
        const phone = w < 600 && h > w;
        const ok = r.scroll <= 0 && !r.sticking.length && homeVisible && r.mirrorIn && (!phone || keysOnScreen);
        if (!ok) fails++;
        console.log(`${ok ? "PASS" : "FAIL"} ${w}x${h} ${lang} ${path} scroll=${r.scroll} mirror=${r.mirrorIn} keys=${keysOnScreen} ${r.sticking.join(",")}`);
        if (shots && lang === "en" && path !== "/") await p.screenshot({ path: `${shots}/size-${w}x${h}.png` });
      }
      await ctx.close();
    }
  }
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
})();
