import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTableBlock } from "../src/util/tableBlock";

test("buildTableBlock: caption block includes the required '| <' (above-table) modifier", () => {
  const block = buildTableBlock({ columns: 2, rows: 1, caption: "Results" });
  const lines = block.split("\n");
  assert.equal(lines[0], "/// table-caption | <");
  assert.equal(lines[1], "Results");
  assert.equal(lines[2], "///");
});

test("buildTableBlock: builds a header row, separator row, and the right number of body rows", () => {
  const block = buildTableBlock({ columns: 3, rows: 2, caption: "T" });
  const lines = block.split("\n");
  // index 3 is blank line after ///, 4 = header, 5 = separator, 6-7 = body rows
  assert.equal(lines[4], "| Column 1 | Column 2 | Column 3 |");
  assert.equal(lines[5], "| :--- | :--- | :--- |");
  assert.equal(lines.length, 8);
});

test("buildTableBlock: body row cell count matches the column count", () => {
  const block = buildTableBlock({ columns: 4, rows: 1, caption: "T" });
  const bodyRow = block.split("\n").at(-1)!;
  assert.equal(bodyRow.split("|").length - 2, 4);
});
