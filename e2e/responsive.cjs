// Every common screen size × 3 languages × 404 + home: no sideways scroll, nothing sticking out, key controls visible.
const { chromium } = require(process.env.PW || "playwright");
const base = process.argv[2] || "http://localhost:4040";
const shots = process.argv[3];
const sizes = [[320, 640], [360, 740], [375, 667], [390, 844], [414, 896], [740, 360], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080]];
(async () => {
  const b = await chromium.launch();
  let fails = 0;
  for (const [w, h] of sizes) {
    for (const lang of ["en", "hi", "es"]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: lang });
      const p = await ctx.newPage();
      for (const path of ["/deep/lost/page", "/"]) {
        await p.goto(base + path, { waitUntil: "networkidle" });
        if (path !== "/") {
          await p.evaluate(() => { const d = document.getElementById("dial"); d.value = document.querySelector("#how strong").textContent.replace(/[^0-9]/g, ""); d.dispatchEvent(new Event("input")); });
          await p.evaluate(() => document.getElementById("hold").click());
          await p.waitForTimeout(500);
        }
        const r = await p.evaluate(() => {
          const vw = document.documentElement.clientWidth;
          const sticking = [...document.querySelectorAll("body *")].filter((n) => {
            const box = n.getBoundingClientRect();
            return box.width > 0 && (box.right > vw + 1 || box.left < -1) && !n.closest(".skip, .scene");
          }).map((n) => n.tagName + "." + n.className).slice(0, 3);
          return { scroll: document.documentElement.scrollWidth - vw, sticking };
        });
        const homeVisible = path === "/" || await p.locator("a[href='/']").first().isVisible();
        const answered = path === "/" || await p.locator("#answer a").isVisible();
        const ok = r.scroll <= 0 && !r.sticking.length && homeVisible && answered;
        if (!ok) fails++;
        console.log(`${ok ? "PASS" : "FAIL"} ${w}x${h} ${lang} ${path} scroll=${r.scroll} ${r.sticking.join(",")}`);
        if (shots && lang === "en" && path !== "/") await p.screenshot({ path: `${shots}/size-${w}x${h}.png`, fullPage: true });
      }
      await ctx.close();
    }
  }
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
})();
