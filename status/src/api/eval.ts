import { fetchFolder, fetchTextFile, type TextFile } from "@/api/contents";
import type { EvalPoint, EvalSummary } from "@/features/eval/types/eval";
import type { ContentEntry } from "@/types/github";

/** 엔진의 eval 역할이 기본 브랜치의 결과를 쌓는 브랜치입니다. */
export const EVAL_BRANCH: string = "claude-eval";

export const evalQueryKeys = {
  skills: ["eval-skills"] as const,
  history: (skill: string) => ["eval-history", skill] as const,
  latest: (skill: string) => ["eval-latest", skill] as const,
  failures: (skill: string) => ["eval-failures", skill] as const,
};

/** 결과가 쌓인 스킬입니다. 기록 브랜치가 아직 없으면 빈 목록입니다. */
export async function fetchEvalSkills(): Promise<readonly string[]> {
  const entries: readonly ContentEntry[] = await fetchFolder("results", EVAL_BRANCH);
  return entries.filter((entry: ContentEntry) => entry.type === "dir").map((entry: ContentEntry) => entry.name);
}

export async function fetchEvalHistory(skill: string): Promise<readonly EvalPoint[]> {
  const file: TextFile | null = await fetchTextFile(`results/${skill}/history.json`, EVAL_BRANCH);
  return file === null ? [] : JSON.parse(file.text);
}

export async function fetchEvalLatest(skill: string): Promise<EvalSummary | null> {
  const file: TextFile | null = await fetchTextFile(`results/${skill}/latest.json`, EVAL_BRANCH);
  return file === null ? null : JSON.parse(file.text);
}

export async function fetchEvalFailures(skill: string): Promise<string> {
  const file: TextFile | null = await fetchTextFile(`results/${skill}/failures.md`, EVAL_BRANCH);
  return file === null ? "" : file.text;
}
