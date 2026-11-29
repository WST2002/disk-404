import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BAND, HOME_FREQ, GHOST_FREQS, ROUTES,
  parsePath, guessRoute, editDistance, lostFrequency, nearestSignal, signalStrength,
  clampToBand, formatKhz, nextGhost,
} from "../public/assets/core.js";

test("the band uses 9 kHz channels and the station sits on 1404 kHz", () => {
  assert.equal(BAND.min % BAND.step, 0);
  assert.equal(BAND.max % BAND.step, 0);
  assert.equal(HOME_FREQ % BAND.step, 0);
  for (const f of GHOST_FREQS) assert.equal(f % BAND.step, 0, `${f} is on a channel`);
  assert.equal(new Set(GHOST_FREQS).size, 12);
});

test("a lost address always tunes to the same free channel", () => {
  const a = lostFrequency("/deep/lost/page");
  assert.equal(a, lostFrequency("/deep/lost/page"));
  assert.equal(a % BAND.step, 0);
  assert.ok(a >= BAND.min && a <= BAND.max);
  assert.notEqual(lostFrequency("/ghost"), lostFrequency("/about-us"));
});

test("a lost frequency never sits on top of a ghost voice or the station", () => {
  for (let i = 0; i < 500; i++) {
    const f = lostFrequency(`/page-${i}/x${i * 7}`);
    for (const g of [...GHOST_FREQS, HOME_FREQ]) assert.ok(Math.abs(f - g) >= 36, `${f} too close to ${g}`);
  }
});

test("trailing slashes, query and hash do not change the frequency", () => {
  assert.equal(lostFrequency("/ghost/"), lostFrequency("/ghost"));
  assert.equal(lostFrequency("/ghost?x=1#y"), lostFrequency("/ghost"));
});

test("the needle is pulled in to a signal within three channels", () => {
  const signals = [{ id: "lost", freq: 900 }, { id: "g", freq: 999 }];
  assert.equal(nearestSignal(927, signals).id, "lost");
  assert.equal(nearestSignal(936, signals), null);
  assert.equal(nearestSignal(990, signals).id, "g");
  assert.equal(nearestSignal(900, signals).distance, 0);
});

test("signal strength fades with distance", () => {
  assert.equal(signalStrength(0), 1);
  assert.ok(signalStrength(9) > signalStrength(27));
  assert.equal(signalStrength(60), 0);
});

test("tuning helpers stay on the band", () => {
  assert.equal(clampToBand(100), BAND.min);
  assert.equal(clampToBand(5000), BAND.max);
  assert.equal(clampToBand(1000), 999);
  assert.equal(formatKhz(1107, "en"), "1,107 kHz");
});

test("spoken name comes from the last part of the address", () => {
  assert.equal(parsePath("/deep/lost/page").spoken, "page");
  assert.equal(parsePath("/about-us/").spoken, "about us");
  assert.equal(parsePath("/old_blog.html").spoken, "old blog");
  assert.equal(parsePath("/").spoken, "");
  assert.equal(parsePath("/%E0%A4%AE%E0%A4%A6%E0%A4%A6").spoken, "मदद");
  assert.equal(parsePath("/%E0%A4").spoken, "%e0%a4");
  assert.equal(parsePath("/" + "x".repeat(80)).spoken.length, 32);
  assert.deepEqual(parsePath("/deep/lost/page").words, ["deep", "lost", "page"]);
});

test("guessRoute finds the nearest real page", () => {
  assert.equal(guessRoute(["about", "us"]).route.path, "/about");
  assert.equal(guessRoute(["readme"]).route.path, "/about");
  assert.equal(guessRoute(["projetcs"]).route.path, "/programs");
  assert.equal(guessRoute(["shows"]).route.path, "/programs");
  assert.equal(guessRoute(["blgo"]).route.path, "/letters");
  assert.equal(guessRoute(["lett"]).route.path, "/letters");
  assert.equal(guessRoute(["ghost"]).confident, false);
  assert.equal(guessRoute(["ghost"]).route.path, "/");
  assert.equal(guessRoute([]).route.path, "/");
  assert.equal(guessRoute(["deep", "lost", "page"]).confident, false);
  assert.equal(guessRoute(["contct"]).route.path, "/about");
  assert.equal(ROUTES.length, 4);
});

test("edit distance counts a swap as one mistake", () => {
  assert.equal(editDistance("kitten", "sitting"), 3);
  assert.equal(editDistance("blgo", "blog"), 1);
});

test("the next ghost skips voices already heard and wraps around", () => {
  assert.equal(nextGhost(new Set(), 0), GHOST_FREQS[0]);
  assert.equal(nextGhost(new Set(), 5), GHOST_FREQS[5]);
  assert.equal(nextGhost(new Set([GHOST_FREQS[5]]), 5), GHOST_FREQS[6]);
  assert.equal(nextGhost(new Set([GHOST_FREQS[11]]), 11), GHOST_FREQS[0]);
  assert.equal(nextGhost(new Set(GHOST_FREQS), 3), null);
});
