const assert = require("node:assert");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

test("같은 sha 로 다시 돌리면 앞 줄을 지우고 한 줄만 남긴다", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eval-history-"));
  const historyPath = path.join(dir, "history.json");
  const summaryPath = path.join(dir, "summary.json");
  fs.writeFileSync(
    historyPath,
    JSON.stringify([
      { sha: "a", overall: 0.5 },
      { sha: "b", overall: 0.6 },
    ]),
  );
  fs.writeFileSync(summaryPath, JSON.stringify({ sha: "b", overall: 0.9, partial: false }));
  execFileSync("node", [path.join(__dirname, "history.js"), historyPath, summaryPath]);
  const history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
  assert.deepStrictEqual(
    history.map((point) => [point.sha, point.overall]),
    [
      ["a", 0.5],
      ["b", 0.9],
    ],
  );
  fs.rmSync(dir, { recursive: true });
});
