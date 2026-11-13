import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

import {
  convertSimfile,
  parseSimfile,
  serializeSimfile,
} from "../dist/modules/index.js";

const sourceSm = [
  "#TITLE:Example;",
  "#BPMS:0=120;",
  "#NOTES:dance-single:One:Hard:8:0,0,0,0,0:",
  "1000",
  "0000",
  ",",
  "0000",
  "0001",
  ";",
].join("\n");

test("SM converts to SSC with version and separate measure delimiters", () => {
  const result = convertSimfile(sourceSm, "sm", "ssc");

  assert.match(result.text, /^#VERSION:0\.83;/);
  assert.match(result.text, /1000\n0000\n,\n0000\n0001/);

  const parsed = parseSimfile(result.text, "ssc");
  assert.equal(parsed.charts.length, 1);
  assert.deepEqual(parsed.charts[0]?.notes, [
    ["1000", "0000"],
    ["0000", "0001"],
  ]);
});

test("SSC parses chart tags and warns when legacy SM cannot represent them", () => {
  const source = [
    "#VERSION:0.83;",
    "#TITLE:Example;",
    "#NOTEDATA:;",
    "#STEPSTYPE:dance-single;",
    "#DIFFICULTY:Challenge;",
    "#METER:10;",
    "#CHARTNAME:Custom;",
    "#NOTES:",
    "1000",
    "0000",
    ";",
  ].join("\n");
  const result = convertSimfile(source, "ssc", "sm");

  assert.match(result.text, /#NOTES:dance-single::Challenge:10::/);
  assert.deepEqual(result.warnings, [
    "Chart 1 fields not represented in .sm: CHARTNAME",
  ]);
});

test("unknown song tags survive parse and serialization", () => {
  const parsed = parseSimfile("#TITLE:Example;\n#FUTURETAG:keep me;\n", "sm");
  const result = serializeSimfile(parsed, "ssc");

  assert.match(result.text, /#FUTURETAG:keep me;/);
});

test("SM structural NOTEDATA tags do not create an empty SSC chart", () => {
  const source = [
    "#TITLE:Example;",
    "#NOTEDATA:;",
    "#NOTES:dance-single:One:Hard:8:0,0,0,0,0:",
    "1000",
    ";",
  ].join("\n");
  const result = convertSimfile(source, "sm", "ssc");
  const parsed = parseSimfile(result.text, "ssc");

  assert.equal(parsed.charts.length, 1);
  assert.deepEqual(parsed.charts[0]?.notes, [["1000"]]);
});

test("standalone browser export exposes the API without module imports", async () => {
  const bundlePath = new URL("../dist/simfiles.js", import.meta.url);
  const bundle = await readFile(bundlePath, "utf8");
  const browserGlobal = {};

  runInNewContext(bundle, browserGlobal);

  assert.equal(typeof browserGlobal.Simfiles.convertSimfile, "function");
  const result = browserGlobal.Simfiles.convertSimfile(sourceSm, "sm", "ssc");
  assert.match(result.text, /^#VERSION:0\.83;/);
});
