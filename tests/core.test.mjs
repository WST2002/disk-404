import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePath, guessRoute, toDosName, normaliseKey, editDistance, fakeSize, maskPath } from "../public/assets/core.js";

test("nested path becomes a DOS path with the first letter lost", () => {
  const p = parsePath("/deep/lost/page");
  assert.equal(p.fileName, "PAGE");
  assert.equal(p.masked, "?AGE");
  assert.equal(p.firstChar, "P");
  assert.equal(p.fullPath, String.raw`C:\DEEP\LOST\PAGE.HTM`);
});

test("long and odd names are cut to 8.3 style", () => {
  assert.equal(toDosName("my-super-long-page-name.html"), "MYSUPERL");
  assert.equal(toDosName("%E0%A4%AE%E0%A4%A6%E0%A4%A6"), "PAGE");
  assert.equal(toDosName("%E0%A4"), "E0A4");
  assert.equal(parsePath("/").fileName, "PAGE");
  assert.equal(parsePath("/a/b/c?x=1#y").fullPath, String.raw`C:\A\B\C.HTM`);
});

test("very deep paths keep only the last six parts", () => {
  const p = parsePath("/1/2/3/4/5/6/7/8/9");
  assert.equal(p.fullPath, String.raw`C:\4\5\6\7\8\9.HTM`);
});

test("guessRoute finds the nearest real directory", () => {
  assert.equal(guessRoute(["about"]).route.path, "/readme");
  assert.equal(guessRoute(["projetcs"]).route.path, "/programs");
  assert.equal(guessRoute(["blgo"]).route.path, "/letters");
  assert.equal(guessRoute(["lett"]).route.path, "/letters");
  assert.equal(guessRoute(["ghost"]).confident, false);
  assert.equal(guessRoute(["ghost"]).route.path, "/");
  assert.equal(guessRoute([]).route.path, "/");
});

test("only letters, digits and ? are accepted as the first character", () => {
  assert.equal(normaliseKey("p"), "P");
  assert.equal(normaliseKey("7"), "7");
  assert.equal(normaliseKey("?"), "?");
  assert.equal(normaliseKey("Enter"), null);
  assert.equal(normaliseKey("-"), null);
});

test("helpers are stable", () => {
  assert.equal(editDistance("kitten", "sitting"), 3);
  assert.equal(editDistance("blgo", "blog"), 1);
  assert.equal(fakeSize("PAGE"), fakeSize("PAGE"));
});

test("weak look-alikes do not invent a route", () => {
  assert.equal(guessRoute(["deep", "lost", "page"]).confident, false);
  assert.equal(guessRoute(["contct"]).route.path, "/readme");
  assert.equal(guessRoute(["gmes"]).route.path, "/programs");
});

test("dot-files use the name after the dot; non-Latin names fall back to PAGE", () => {
  assert.equal(parsePath("/.env").fileName, "ENV");
  assert.equal(parsePath("/.env").fallback, false);
  assert.equal(parsePath("/%E0%A4%AE%E0%A4%A6%E0%A4%A6").fileName, "PAGE");
  assert.equal(parsePath("/%E0%A4%AE%E0%A4%A6%E0%A4%A6").fallback, true);
  assert.equal(parsePath("/").fallback, true);
});

test("maskPath erases the first letter of the last part of the address", () => {
  assert.equal(maskPath("/about-us", "A"), "/_bout-us");
  assert.equal(maskPath("/deep/lost/page", "P"), "/deep/lost/_age");
  assert.equal(maskPath("/ghost/", "G"), "/_host/");
  assert.equal(maskPath("/.env", "E"), "/._nv");
  assert.equal(maskPath("/Projects.html", "P"), "/_rojects.html");
});

test("maskPath leaves addresses alone when the letter cannot be found safely", () => {
  assert.equal(maskPath("/%E0%A4%AE", "P"), null);
  assert.equal(maskPath("/", "P"), null);
  assert.equal(maskPath("/-x", "Y"), null);
});
