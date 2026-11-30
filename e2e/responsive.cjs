// Every common screen size × 3 languages × every beat of the story (intro, match, chant, her line, wrong, right):
// no sideways scroll, every text block inside the screen width, and no two visible blocks of text or controls
// overlapping each other (top bar, title, portrait, mirror name, story line, prompts, buttons, keypad).
// Usage: node e2e/responsive.cjs [baseUrl] [shotDir]
const { chromium } = require(process.env.PW || "playwright");
const base = process.argv[2] || "http://localhost:4040";
const shots = process.argv[3];
const all = [[320, 640], [360, 740], [390, 844], [412, 915], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440], [740, 360], [844, 390]];
// SIZES=320x640,360x740 runs only those sizes.
const sizes = process.env.SIZES ? process.env.SIZES.split(",").map((s) => s.split("x").map(Number)) : all;
const BLOCKS = ["#consent", "#mirror", ".bar", "#place-title", ".title-card p", ".portrait", "#fogname", ".caption .voice", "#act-wrap", "#type-prompt", "#ghost-name", "#keys", "#hint", ".howto", "#cta"];

function measure(blocks) {
  const vw = document.documentElement.clientWidth;
  const boxes = [];
  for (const sel of blocks) {
    const n = document.querySelector(sel);
    if (!n) continue;
    const s = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    const hidden = n.closest("[hidden]") || s.visibility === "hidden" || Number(s.opacity) === 0 || r.width < 2 || r.height < 2 || r.width <= 1.5 && r.height <= 1.5;
    if (hidden || s.clipPath === "inset(50%)") continue;
    boxes.push({ sel, r: { l: r.left, t: r.top, rt: r.right, b: r.bottom } });
  }
  // A sticky top bar over content the visitor has scrolled under is not a layout clash.
  const scrolled = scrollY > 0;
  const clash = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].r;
      const b = boxes[j].r;
      // Blocks that sit one inside the other are a container and its part, not a clash.
      const inside = (x, y) => x.l >= y.l - 1 && x.rt <= y.rt + 1 && x.t >= y.t - 1 && x.b <= y.b + 1;
      if (inside(a, b) || inside(b, a)) continue;
      if (scrolled && (boxes[i].sel === ".bar" || boxes[j].sel === ".bar")) continue;
      const w = Math.min(a.rt, b.rt) - Math.max(a.l, b.l);
      const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (w > 2 && h > 2) clash.push(`${boxes[i].sel}×${boxes[j].sel}`);
    }
  }
  const outside = [...document.querySelectorAll("p, h1, h2, li, button, a, legend, figcaption")].filter((n) => {
    const r = n.getBoundingClientRect();
    return r.width > 1 && (r.right > vw + 1 || r.left < -1) && !n.closest(".skip, .sr-only, [hidden]") && getComputedStyle(n).clipPath !== "inset(50%)";
  }).map((n) => n.tagName + "#" + (n.id || n.className)).slice(0, 3);
  return { scroll: document.documentElement.scrollWidth - vw, clash, outside };
}

(async () => {
  const b = await chromium.launch();
  let pass = 0;
  let fails = 0;
  const log = (ok, msg) => { if (ok) pass++; else fails++; console.log(`${ok ? "PASS" : "FAIL"} ${msg}`); };
  for (const [w, h] of sizes) {
    for (const lang of ["en", "hi", "es"]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: lang, hasTouch: w < 900 });
      const p = await ctx.newPage();
      // The story says her name by itself after a few idle seconds, so only press while the button is there.
      const sayHer = async () => { if (await p.locator("#act").isVisible()) await p.locator("#act").click(); };
      const beat = async (name) => {
        const r = await p.evaluate(measure, BLOCKS);
        log(r.scroll <= 0 && !r.clash.length && !r.outside.length, `${w}x${h} ${lang} ${name} scroll=${r.scroll} ${r.clash.join(",")} ${r.outside.join(",")}`);
        if (shots && lang === "en") await p.screenshot({ path: `${shots}/size-${w}x${h}-${name}.png` });
      };
      await p.goto(base + "/about-us", { waitUntil: "load" });
      await p.waitForTimeout(600);
      await p.waitForTimeout(300);
      await beat("1-intro");
      await p.waitForSelector("#act-wrap:not([hidden])", { timeout: 10000 });
      await beat("2-say");
      await sayHer();
      await p.waitForFunction(() => /\d/.test(document.querySelector("#act-prompt").textContent) && !document.querySelector("#act-wrap").hidden, null, { timeout: 9000 }).catch(() => null);
      await sayHer();
      await p.waitForTimeout(300);
      await beat("3-chant");
      await sayHer();
      await p.waitForSelector("#ask:not([hidden])", { timeout: 6000 });
      await p.waitForTimeout(400);
      const keysOnScreen = await p.evaluate(() => document.querySelector("#keys button").getBoundingClientRect().bottom <= innerHeight);
      if (w < 600 && h > w) log(keysOnScreen, `${w}x${h} ${lang} first row of letters on the first screen`);
      await beat("4-her");
      await p.keyboard.press("m");
      await p.waitForTimeout(300);
      await beat("5-wrong");
      await p.keyboard.press("a");
      await p.waitForTimeout(800);
      await beat("6-right");
      await p.goto(base + "/", { waitUntil: "load" });
      const home = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      log(home <= 0, `${w}x${h} ${lang} home page scroll=${home}`);
      await ctx.close();
    }
  }
  await b.close();
  console.log(fails ? `${fails} FAILED, ${pass} passed` : `ALL PASSED (${pass})`);
  process.exit(fails ? 1 : 0);
})();
