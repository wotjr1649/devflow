"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { toCsv } = require("../src/csv");

test("writes a header and rows", () => {
  assert.strictEqual(toCsv([{ a: 1, b: "x" }]), "a,b\n1,x\n");
});
