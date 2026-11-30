// Every required screen size × 3 languages, before and after the curtain: no sideways scroll, no overlapping controls,
// decorations stay out of text and controls, Pip stands apart from the crew, and the whole scene plus the curtain button fit on the first screen. The real pages: 200 and no sideways scroll.
const { chromium } = require(process.env.PW || "playwright");
const base = process.argv[2] || "http://localhost:4095";
const sizes = [[320, 640], [360, 740], [390, 844], [412, 915], [768, 1024], [1366, 768], [1920, 1080], [844, 390]];
(async () => {
  const b = await chromium.launch();
  let fails = 0;
  for (const [w, h] of sizes) {
    for (const lang of ["en", "hi", "es"]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: lang, reducedMotion: "reduce" });
      const p = await ctx.newPage();
      await p.goto(base + "/about-us", { waitUntil: "load" });
      for (const state of ["closed", "open"]) {
        if (state === "open") await p.locator("#pull").click();
        const r = await p.evaluate(() => {
          const vw = document.documentElement.clientWidth;
          const vh = innerHeight;
          const boxes = [".bar a", "#back", "#lang", "#sound", "h1", ".bubble", "#scene", ".act .pull:not([hidden])", "#go:not([hidden])", "#maybe:not([hidden])", ".notit"]
            .flatMap((sel) => [...document.querySelectorAll(sel)].map((n) => ({ sel, box: n.getBoundingClientRect() })))
            .filter((x) => x.box.width > 0);
          const overlaps = [];
          for (let i = 0; i < boxes.length; i++) {
            for (let j = i + 1; j < boxes.length; j++) {
              const a = boxes[i].box, c = boxes[j].box;
              if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) overlaps.push(boxes[i].sel + "/" + boxes[j].sel);
            }
          }
          const offRight = boxes.filter((x) => x.box.right > vw + 1 || x.box.left < -1).map((x) => x.sel);
          const scene = document.getElementById("scene").getBoundingClientRect();
          const action = document.querySelector(".act .pull:not([hidden]), #go:not([hidden])").getBoundingClientRect();
          const m = Math.max(0, (vw - 1280) / 2 + 4);
          const onDecor = boxes.filter((x) => x.box.left < m - 0.5 || x.box.right > vw - m + 0.5).map((x) => "decor:" + x.sel);
          const pip = document.querySelector(".pip").getBoundingClientRect();
          const crew = [...document.querySelectorAll(".crew")].map((n) => n.getBoundingClientRect());
          if (crew.some((c) => c.right > pip.left + 2 && c.left < pip.right - 2 && c.bottom > pip.top + 2 && c.top < pip.bottom - 2)) overlaps.push("pip/crew");
          const code = document.querySelector(".code").getBoundingClientRect();
          const bar = document.querySelector(".bar").getBoundingClientRect();
          if (code.top < bar.bottom + 4) overlaps.push("sticker/bar");
          return { scroll: document.documentElement.scrollWidth - vw, overlaps: overlaps.concat(onDecor), offRight, fits: scene.bottom <= vh && action.bottom <= vh && scene.top >= 0 };
        });
        const ok = r.scroll <= 0 && !r.overlaps.length && !r.offRight.length && r.fits;
        if (!ok) fails++;
        console.log(`${ok ? "PASS" : "FAIL"} ${w}x${h} ${lang} ${state} scroll=${r.scroll} fits=${r.fits} ${r.overlaps.join(",")} ${r.offRight.join(",")}`);
      }
      if (lang === "en") {
        for (const path of ["/", "/readme", "/programs", "/letters"]) {
          const res = await p.goto(base + path, { waitUntil: "load" });
          const r = await p.evaluate(() => {
            const vw = document.documentElement.clientWidth;
            const sticking = [...document.querySelectorAll("body *")].filter((n) => {
              const box = n.getBoundingClientRect();
              return box.width > 0 && (box.right > vw + 1 || box.left < -1) && !n.closest(".skip");
            }).map((n) => n.tagName + "." + n.className).slice(0, 3);
            const m = Math.max(0, (vw - 1040) / 2 + 4);
            const onDecor = [...document.querySelectorAll("h1, p, a:not(.skip), li, .card, .note, .banner")].filter((n) => {
              const box = n.getBoundingClientRect();
              return box.width > 0 && (box.left < m - 0.5 || box.right > vw - m + 0.5);
            }).map((n) => "decor:" + n.tagName).slice(0, 3);
            return { scroll: document.documentElement.scrollWidth - vw, sticking: sticking.concat(onDecor) };
          });
          const ok = res.status() === 200 && r.scroll <= 0 && !r.sticking.length;
          if (!ok) fails++;
          console.log(`${ok ? "PASS" : "FAIL"} ${w}x${h} page ${path} status=${res.status()} scroll=${r.scroll} ${r.sticking.join(",")}`);
        }
      }
      await ctx.close();
    }
  }
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
})();
