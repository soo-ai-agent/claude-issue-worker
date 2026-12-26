import { RoleKey } from "@/config/engine";
import type { LogHeader } from "@/features/logs/types/log-header";

import { readCommitTitles, countFindings } from "./summary";

function findLastValue(lines: readonly string[], pattern: RegExp): string | undefined {
  return lines.reduce((found: string | undefined, line: string): string | undefined => pattern.exec(line)?.[1] ?? found, undefined);
}

function makeWorkDoneText(lines: readonly string[]): string {
  if (lines.some((line: string): boolean => line.startsWith("변경 없음"))) {
    return "살펴봤지만 코드는 바꾸지 않았어요.";
  }
  const commitCount: number = readCommitTitles(lines).length;
  if (commitCount === 0) {
    return "";
  }
  const fileCount: number = new Set(lines.flatMap((line: string): string | [] => /^→ (?:Edit|Write)\s+(\S+)/.exec(line)?.[1] ?? [])).size;
  const pullNumber: string | undefined = findLastValue(lines, /^PR #(\d+) 생성됨/);
  const isPushed: boolean = lines.some((line: string): boolean => /^To https?:\/\//.test(line));
  return [
    `${fileCount === 0 ? "" : `파일 ${fileCount}개를 고쳐 `}커밋 ${commitCount}개를 만들었어요.`,
    pullNumber !== undefined ? `PR #${pullNumber} 을 열었어요.` : isPushed ? "PR 에 올렸어요." : "",
  ].filter((part: string): boolean => part !== "").join(" ");
}

function makeTestDoneText(lines: readonly string[]): string {
  const exitCode: string | undefined = findLastValue(lines, /^테스트 명령 종료 코드: (\d+)/);
  const verdict: string | undefined = exitCode !== undefined && exitCode !== "0" ? "FAILED" : findLastValue(lines, /^VERDICT:\s*(\S+)/);
  if (verdict === undefined) {
    return "";
  }
  const wrote: string = lines.some((line: string): boolean => /테스트 쓰기 — 사람이 push 한/.test(line)) ? "테스트를 돌" : "테스트를 쓰고 돌";
  const passCount: string | undefined = findLastValue(lines, /^ℹ pass (\d+)/);
  const reason: string = findLastValue(lines, /^REASON:\s*(.+)$/) ?? "";
  if (verdict === "PASSED") {
    return `${wrote}려 통과시켰어요. ${reason || (passCount === undefined ? "" : `테스트 ${passCount}개가 통과했어요.`)}`.trim();
  }
  return verdict === "FAILED" ? `${wrote}렸는데 통과하지 못했어요. ${reason}`.trim() : `테스트를 끝까지 돌리지 못했어요. ${reason}`.trim();
}

function makeReviewDoneText(lines: readonly string[]): string {
  const verdict: string | undefined = findLastValue(lines, /^VERDICT:\s*(\S+)/);
  if (verdict === undefined) {
    return "";
  }
  const reason: string = findLastValue(lines, /^REASON:\s*(.+)$/) ?? "";
  if (verdict === "APPROVED") {
    return `바뀐 코드를 읽고 고칠 점 없이 통과시켰어요. ${reason}`.trim();
  }
  if (verdict !== "CHANGES_REQUESTED") {
    return `바뀐 코드를 읽었지만 통과인지 판단하지 못했어요. ${reason}`.trim();
  }
  const findings: number = countFindings(lines) ?? 0;
  return `바뀐 코드를 읽고 ${findings === 0 ? "고칠 점을" : `고칠 점 ${findings}개를`} 찾았어요. ${reason}`.trim();
}

function makeDispatchDoneText(lines: readonly string[]): string {
  const started: string[] = lines.flatMap((line: string): string | [] => /^issue #(\d+):? 착수/.exec(line)?.[1] ?? []);
  const askedCount: number = lines.filter((line: string): boolean => line.includes("질문했어요")).length;
  const parts: string[] = [
    started.length === 0 ? "" : `이슈 ${started.map((number: string): string => `#${number}`).join(", ")} 를 일꾼에게 맡겼어요.`,
    askedCount === 0 ? "" : `이슈 ${askedCount}개에 완료 기준을 물었어요.`,
  ].filter((part: string): boolean => part !== "");
  if (parts.length > 0) {
    return parts.join(" ");
  }
  const checkedCount: string | undefined = findLastValue(lines, /^검사 (\d+)건/);
  if (checkedCount === undefined) {
    return "";
  }
  return checkedCount === "0" ? "맡길 이슈가 없었어요." : `이슈 ${checkedCount}개를 살펴봤지만 새로 맡길 것은 없었어요.`;
}

type WatchAction = readonly [RegExp, (pull: string) => string];

const WATCH_ACTIONS: readonly WatchAction[] = [
  [/병합했어요/, (pull: string): string => `PR #${pull} 이 자동 검사를 통과해 병합했어요.`],
  [/병합하지 못했어요/, (pull: string): string => `PR #${pull} 을 병합하지 못해 사람에게 넘겼어요.`],
  [/멈춤/, (pull: string): string => `PR #${pull} 은 자동 검사가 계속 실패해 사람에게 넘겼어요.`],
  [/고치기 요청/, (pull: string): string => `PR #${pull} 의 자동 검사가 실패해 일꾼에게 고쳐 달라고 했어요.`],
  [/claude-passed 를 붙여요/, (pull: string): string => `PR #${pull} 이 자동 검사를 통과해 사람이 병합하도록 넘겼어요.`],
  [/CI pending|다음에 봐요/, (pull: string): string => `PR #${pull} 의 자동 검사가 끝나기를 기다렸어요.`],
];

function makeWatchDoneText(lines: readonly string[]): string {
  const textByPull: Map<string, string> = new Map();
  for (const line of lines) {
    const pull: string | undefined = /^(?:⚠ )?PR #(\d+)/.exec(line)?.[1];
    const action: WatchAction | null = pull === undefined ? null : WATCH_ACTIONS.find(([pattern]: WatchAction): boolean => pattern.test(line)) ?? null;
    if (pull !== undefined && action !== null) {
      textByPull.set(pull, action[1](pull));
    }
  }
  if (textByPull.size > 0) {
    return [...textByPull.values()].join(" ");
  }
  return lines.some((line: string): boolean => /^한도 라벨 0건, CI 대기\S* 0건을 봐요/.test(line)) ? "지켜볼 PR 이 없었어요." : "";
}

function makeCleanupDoneText(lines: readonly string[]): string {
  const doneTexts: string[] = lines.flatMap((line: string): string[] => {
    const match: RegExpExecArray | null = /^(issue|PR) #(\d+).*(닫았어요|지웠어요)/.exec(line);
    if (match === null) {
      return [];
    }
    return [match[1] === "issue" ? `일이 끝난 이슈 #${match[2]} 를 닫았어요.` : `이슈가 닫힌 PR #${match[2]} 을 닫았어요.`];
  });
  if (doneTexts.length > 0) {
    return doneTexts.join(" ");
  }
  return lines.some((line: string): boolean => line.startsWith("정리할 것이 없어요")) ? "끝난 일이 없어 정리한 것이 없어요." : "";
}

function makeEvalDoneText(lines: readonly string[]): string {
  const skills: string[] = lines.flatMap((line: string): string | [] => /^## 🧪 Eval — (\S+)/.exec(line)?.[1] ?? []);
  if (skills.length === 0) {
    return "";
  }
  const score: string | undefined = skills.length === 1 ? findLastValue(lines, /^\| \*\*전체\*\* \| [^|]+ \| \*\*([^*]+)\*\*/) : undefined;
  const isFailed: boolean = lines.some((line: string): boolean => line.startsWith("❌"));
  return `스킬 ${skills.join(", ")} 을 채점했어요.${score === undefined ? "" : ` 점수는 ${score} 예요.`} ${isFailed ? "기준에 못 미쳤어요." : "기준을 지켰어요."}`;
}

function makeWorkspaceDoneText(lines: readonly string[]): string {
  if (lines.some((line: string): boolean => /^── 3\/3 정리 — 변경 버리기/.test(line))) {
    return "대화로 이슈 초안을 다듬었어요.";
  }
  const commitCount: number = readCommitTitles(lines).length;
  if (commitCount > 0) {
    return `대화에서 부탁받은 대로 고쳐 커밋 ${commitCount}개를 만들었어요.`;
  }
  return lines.some((line: string): boolean => line.startsWith("✅ 완료")) ? "대화에 답했고 코드는 바꾸지 않았어요." : "";
}

const DONE_TEXT_MAKERS: Record<RoleKey, (lines: readonly string[]) => string> = {
  [RoleKey.WORK]: makeWorkDoneText,
  [RoleKey.TEST]: makeTestDoneText,
  [RoleKey.REVIEW]: makeReviewDoneText,
  [RoleKey.DISPATCH]: makeDispatchDoneText,
  [RoleKey.WATCH]: makeWatchDoneText,
  [RoleKey.CLEANUP]: makeCleanupDoneText,
  [RoleKey.EVAL]: makeEvalDoneText,
  [RoleKey.WORKSPACE]: makeWorkspaceDoneText,
};

// 엔진이 머리말에 did= 를 남기기 전의 옛 로그만 본문에서 문장을 만든다
export function getDoneText(header: LogHeader | null, role: string, lines: readonly string[]): string {
  return header?.doneText ?? DONE_TEXT_MAKERS[role as RoleKey]?.(lines) ?? "";
}
