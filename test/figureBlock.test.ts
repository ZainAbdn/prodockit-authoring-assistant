import assert from "node:assert/strict";
import { test } from "node:test";
import { buildFigureBlock } from "../src/util/figureBlock";

test("buildFigureBlock: matches the pd-figure snippet shape", () => {
  const block = buildFigureBlock({
    altText: "Architecture diagram",
    relativePath: "assets/architecture.png",
    width: "600",
    caption: "System architecture overview.",
  });
  assert.equal(
    block,
    [
      '![Architecture diagram](assets/architecture.png){ width="600" }',
      "/// figure-caption",
      "System architecture overview.",
      "///",
    ].join("\n")
  );
});

test("buildFigureBlock: matches the pd-screenshot snippet shape (adds .screenshot)", () => {
  const block = buildFigureBlock({
    altText: "Grafana dashboard",
    relativePath: "assets/dashboard.png",
    width: "600",
    screenshot: true,
    caption: "The provisioned Grafana dashboard.",
  });
  assert.match(block.split("\n")[0], /\{ width="600" \.screenshot \}$/);
});

test("buildFigureBlock: omits the attr_list block entirely when no width/screenshot given", () => {
  const block = buildFigureBlock({
    altText: "Logo",
    relativePath: "assets/logo.png",
    caption: "Logo.",
  });
  assert.equal(block.split("\n")[0], "![Logo](assets/logo.png)");
});
