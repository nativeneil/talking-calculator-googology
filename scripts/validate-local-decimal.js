#!/usr/bin/env node
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

async function run() {
  const root = path.resolve(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const source = html.match(/<script src="(\.\/vendor\/[^"]+\/decimal\.js)" defer>/);
  assert.ok(source, "Decimal must load locally before the calculator starts");
  const context = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, source[1]), "utf8"), context);
  globalThis.Decimal = context.Decimal;
  const { evaluate } = await import("../js/evaluate.js");
  assert.equal(evaluate(["0.1", "+", "0.2"]).toString(), "0.3");
  assert.equal(evaluate(["2", "+", "3", "*", "4"]).toString(), "14");
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
