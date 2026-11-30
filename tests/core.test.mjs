import { test } from "node:test";
import assert from "node:assert/strict";
import { pathWords, shortPath, guessRoute, editDistance } from "../public/assets/core.js";

test("pathWords splits the address into lower-case words", () => {
  assert.deepEqual(pathWords("/About-Us.html"), ["about", "us"]);
  assert.deepEqual(pathWords("/deep/lost/page?x=1#y"), ["deep", "lost", "page"]);
  assert.deepEqual(pathWords("/"), []);
  assert.deepEqual(pathWords("/1/2/3/4/5/6/7/8/9"), ["4", "5", "6", "7", "8", "9"]);
});

test("shortPath decodes and trims long addresses", () => {
  assert.equal(shortPath("/about-us"), "/about-us");
  assert.equal(shortPath("/caf%C3%A9"), "/café");
  assert.equal(shortPath("/%E0%A4"), "/%E0%A4");
  assert.equal(shortPath("/a-very-long-address-that-goes-on-and-on"), "/a-very-long-address-th…");
  assert.equal(shortPath("/x?y=1"), "/x");
});

test("guessRoute finds the nearest real page", () => {
  assert.equal(guessRoute(pathWords("/about-us")).route.path, "/readme");
  assert.equal(guessRoute(["projetcs"]).route.path, "/programs");
  assert.equal(guessRoute(["blgo"]).route.path, "/letters");
  assert.equal(guessRoute(["lett"]).route.path, "/letters");
  assert.equal(guessRoute(["ghost"]).confident, false);
  assert.equal(guessRoute(["ghost"]).route.path, "/");
  assert.equal(guessRoute([]).route.path, "/");
});

test("a swap of two neighbouring letters costs one edit", () => {
  assert.equal(editDistance("blgo", "blog"), 1);
  assert.equal(editDistance("abc", "abc"), 0);
  assert.equal(editDistance("", "abc"), 3);
});
