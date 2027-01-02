import assert from "node:assert";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

interface Point {
  sha: string;
  overall: number;
}

test("같은 sha 로 다시 돌리면 앞 줄을 지우고 한 줄만 남긴다", (): void => {
  const dir: string = fs.mkdtempSync(path.join(os.tmpdir(), "eval-history-"));
  const historyPath: string = path.join(dir, "history.json");
  const summaryPath: string = path.join(dir, "summary.json");
  const oldPoints: Point[] = [
    { sha: "a", overall: 0.5 },
    { sha: "b", overall: 0.6 },
  ];
  fs.writeFileSync(historyPath, JSON.stringify(oldPoints));
  fs.writeFileSync(summaryPath, JSON.stringify({ sha: "b", overall: 0.9, partial: false }));
  execFileSync("node", [path.join(import.meta.dirname, "history.ts"), historyPath, summaryPath]);
  const history: Point[] = JSON.parse(fs.readFileSync(historyPath, "utf8"));
  assert.deepStrictEqual(
    history.map((point: Point): [string, number] => [point.sha, point.overall]),
    [
      ["a", 0.5],
      ["b", 0.9],
    ],
  );
  fs.rmSync(dir, { recursive: true });
});
