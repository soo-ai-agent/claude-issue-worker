import fs from "node:fs";
import type { Summary } from "./types.ts";

type HistoryPoint = Omit<Summary, "skill" | "pr" | "margin" | "cases" | "problems">;

// 예전에 쌓인 줄에는 나중에 생긴 지표가 없다
type SavedPoint = Pick<HistoryPoint, "sha">;

const [historyPath, summaryPath]: string[] = process.argv.slice(2);
const summary: Summary = JSON.parse(fs.readFileSync(summaryPath, "utf8"));
const point: HistoryPoint = {
  sha: summary.sha,
  at: summary.at,
  model: summary.model,
  judgeModel: summary.judgeModel,
  runs: summary.runs,
  costUsd: summary.costUsd,
  partial: summary.partial,
  overall: summary.overall,
  criteria: summary.criteria,
  gatePassRate: summary.gatePassRate,
  allGatesPass: summary.allGatesPass,
  judgeRepro: summary.judgeRepro,
  latencyP50: summary.latencyP50,
};
const otherPoints: SavedPoint[] = readHistory().filter((saved: SavedPoint): boolean => saved.sha !== summary.sha);
fs.writeFileSync(historyPath, JSON.stringify([...otherPoints, point], null, 2) + "\n");

function readHistory(): SavedPoint[] {
  return fs.existsSync(historyPath) ? JSON.parse(fs.readFileSync(historyPath, "utf8")) : [];
}
