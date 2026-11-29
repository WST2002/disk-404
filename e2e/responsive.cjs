// Every common screen size × 3 languages × 404 + home: no sideways scroll, nothing sticking out, doors and key controls visible.
const { chromium } = require(process.env.PW || "playwright");
const base = process.argv[2] || "http://localhost:4040";
const shots = process.argv[3];
const sizes = [[320, 640], [360, 740], [375, 667], [390, 844], [414, 896], [740, 360], [844, 390], [768, 1024], [1024, 768], [1024, 1366], [1280, 800], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]];
(async () => {
  const b = await chromium.launch({ args: process.platform === "win32" ? ["--use-angle=d3d11"] : ["--use-angle=gl", "--ignore-gpu-blocklist"] });
  let fails = 0;
  for (const [w, h] of sizes) {
    for (const lang of ["en", "hi", "es"]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: lang });
      const p = await ctx.newPage();
      for (const path of ["/deep/lost/page", "/"]) {
        await p.goto(base + path, { waitUntil: "load" });
        if (path !== "/") {
          await p.mouse.move(100, 200);
          await p.waitForSelector("body.three, body.flat", { timeout: 15000 });
          await p.locator("#keys button[data-key=P]").click();
          await p.waitForTimeout(600);
        }
        const r = await p.evaluate(() => {
          const vw = document.documentElement.clientWidth;
          const sticking = [...document.querySelectorAll("body *")].filter((n) => {
            const box = n.getBoundingClientRect();
            return box.width > 0 && (box.right > vw + 1 || box.left < -1) && !n.closest(".skip");
          }).map((n) => n.tagName + "." + n.className).slice(0, 3);
          const doors = [...document.querySelectorAll("#doors .door")].map((d) => d.getBoundingClientRect());
          const doorsIn = doors.every((r) => r.left >= -1 && r.right <= vw + 1 && r.width >= 43);
          return { scroll: document.documentElement.scrollWidth - vw, sticking, doorsIn };
        });
        const homeVisible = path === "/" || await p.locator("a[href='/']").first().isVisible();
        const ok = r.scroll <= 0 && !r.sticking.length && homeVisible && (path === "/" || r.doorsIn);
        if (!ok) fails++;
        console.log(`${ok ? "PASS" : "FAIL"} ${w}x${h} ${lang} ${path} scroll=${r.scroll} doors=${r.doorsIn} ${r.sticking.join(",")}`);
        if (shots && lang === "en" && path !== "/") await p.screenshot({ path: `${shots}/size-${w}x${h}.png` });
      }
      await ctx.close();
    }
  }
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
})();
