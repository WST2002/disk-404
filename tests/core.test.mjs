import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parsePath, guessRoute, editDistance, ghostLetters, ghostShape, ghostRadius,
  nextStory, rememberLost, normaliseKey, storyFor, maskPath, heartGap, ROUTES, STORY_COUNT,
} from "../public/assets/core.js";

test("the ghost is named after the last part of the address", () => {
  assert.equal(parsePath("/deep/lost/page").name, "PAGE");
  assert.equal(parsePath("/about-us").name, "ABOUT-US");
  assert.equal(parsePath("/blog/My Post.html").name, "MY-POST");
  assert.equal(parsePath("/a/b/c?x=1#y").name, "C");
  assert.equal(parsePath("/.env").name, "ENV");
  assert.equal(parsePath("/my-super-long-page-name").name, "MY-SUPER-LONG");
});

test("names without plain letters fall back to an earlier part, then to PAGE", () => {
  assert.equal(parsePath("/notes/%E0%A4%AE%E0%A4%A6%E0%A4%A6").name, "NOTES");
  const p = parsePath("/%E0%A4%AE%E0%A4%A6%E0%A4%A6");
  assert.equal(p.name, "PAGE");
  assert.equal(p.fallback, true);
  assert.equal(parsePath("/").name, "PAGE");
  assert.equal(parsePath("/ghost").fallback, false);
});

test("the shown path is decoded and kept short", () => {
  assert.equal(parsePath("/deep/lost/page").path, "/deep/lost/page");
  assert.equal(parsePath("/1/2/3/4/5/6/7/8/9").path, "/4/5/6/7/8/9");
  assert.ok(parsePath("/" + "x".repeat(200)).path.length <= 60);
  assert.equal(parsePath("/%E0%A4").path, "/%E0%A4");
});

test("guessRoute finds the nearest room", () => {
  assert.equal(guessRoute(["about"]).route.path, "/study");
  assert.equal(guessRoute(["projetcs"]).route.path, "/workshop");
  assert.equal(guessRoute(["blgo"]).route.path, "/letters");
  assert.equal(guessRoute(["lett"]).route.path, "/letters");
  assert.equal(guessRoute(["contct"]).route.path, "/study");
  assert.equal(guessRoute(["gmes"]).route.path, "/workshop");
  assert.equal(guessRoute(["lobby"]).route.path, "/");
});

test("weak look-alikes do not invent a room", () => {
  assert.equal(guessRoute(["ghost"]).confident, false);
  assert.equal(guessRoute(["ghost"]).route.path, "/");
  assert.equal(guessRoute(["deep", "lost", "page"]).confident, false);
  assert.equal(guessRoute([]).route.path, "/");
});

test("edit distance counts a swap as one typo", () => {
  assert.equal(editDistance("kitten", "sitting"), 3);
  assert.equal(editDistance("blgo", "blog"), 1);
});

test("ghost letters repeat the name in reading order", () => {
  assert.deepEqual(ghostLetters("AB", 5), ["A", "B", "A", "B", "A"]);
  assert.deepEqual(ghostLetters("", 3), ["P", "A", "G"]);
  assert.equal(ghostLetters("ABOUT-US", 48).length, 48);
});

test("ghost shape gives exactly the asked number of points inside the silhouette", () => {
  for (const n of [12, 30, 48, 64]) {
    const pts = ghostShape(n);
    assert.equal(pts.length, n);
    for (const p of pts) {
      assert.ok(p.y >= 0 && p.y <= 1, `y in range for ${n}`);
      assert.ok(Math.hypot(p.x, p.z) <= ghostRadius(p.y) + 1e-9, `inside radius for ${n}`);
      assert.ok(p.z >= 0, "letters sit on the front");
    }
  }
  assert.ok(ghostRadius(0) > ghostRadius(0.6), "hem is wider than the neck");
  assert.equal(ghostRadius(1), 0);
});

test("story ghosts come out in order and never repeat until all are met", () => {
  assert.equal(nextStory(new Set()), 0);
  assert.equal(nextStory(new Set([0, 1]), 0), 2);
  assert.equal(nextStory(new Set([5]), 5), 6);
  assert.equal(nextStory(new Set([11]), 11), 0);
  assert.equal(nextStory(new Set(Array.from({ length: STORY_COUNT }, (_, i) => i))), -1);
});

test("earlier lost addresses are remembered newest first without the current one", () => {
  const first = rememberLost(null, "/a");
  assert.deepEqual(first, { stored: ["/a"], earlier: [] });
  const second = rememberLost(["/a", "/b"], "/c", 3);
  assert.deepEqual(second.stored, ["/c", "/a", "/b"]);
  assert.deepEqual(second.earlier, ["/a", "/b"]);
  assert.deepEqual(rememberLost(["/a", 4, "javascript:x"], "/a").earlier, []);
});

test("only letters, digits and ? count as a guess", () => {
  assert.equal(normaliseKey("p"), "P");
  assert.equal(normaliseKey("7"), "7");
  assert.equal(normaliseKey("?"), "?");
  assert.equal(normaliseKey("Enter"), null);
  assert.equal(normaliseKey("-"), null);
});

test("the ghost is missing the first letter of its name", () => {
  const p = parsePath("/about-us");
  assert.equal(p.firstChar, "A");
  assert.equal(p.masked, "_BOUT-US");
  assert.equal(parsePath("/deep/lost/page").masked, "_AGE");
  assert.equal(parsePath("/404").firstChar, "4");
});

test("different wrong letters wake different story ghosts", () => {
  const none = new Set();
  assert.notEqual(storyFor("B", none), storyFor("C", none));
  const k = storyFor("M", none);
  assert.ok(k >= 0 && k < STORY_COUNT);
  assert.equal(storyFor("M", new Set([k])), (k + 1) % STORY_COUNT);
  assert.equal(storyFor("Z", new Set(Array.from({ length: STORY_COUNT }, (_, i) => i))), -1);
});

test("every room has a unique path and id", () => {
  assert.equal(new Set(ROUTES.map((r) => r.path)).size, ROUTES.length);
  assert.equal(new Set(ROUTES.map((r) => r.id)).size, ROUTES.length);
});

test("maskPath erases the first letter of the last part of the address", () => {
  assert.equal(maskPath("/about-us", "A"), "/_bout-us");
  assert.equal(maskPath("/deep/lost/page", "P"), "/deep/lost/_age");
  assert.equal(maskPath("/ghost/", "G"), "/_host/");
  assert.equal(maskPath("/.env", "E"), "/._nv");
});

test("maskPath leaves addresses alone when the letter cannot be found safely", () => {
  assert.equal(maskPath("/%E0%A4%AE", "P"), null);
  assert.equal(maskPath("/", "P"), null);
  assert.equal(maskPath("/-x", "Y"), null);
});

test("the heart beats faster as the ghost comes closer", () => {
  assert.equal(heartGap(0), 1.15);
  assert.equal(heartGap(1), 0.45);
  assert.ok(heartGap(0.5) < heartGap(0.2));
  assert.equal(heartGap(7), 0.45);
});
