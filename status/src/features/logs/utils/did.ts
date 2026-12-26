import { RoleKey } from "@/config/engine";
import type { LogHeader } from "@/features/logs/types/log-header";

import { commitsOf, countFindings } from "./summary";

// ponytail: 머리말에 did= 가 없는 옛 로그만 여기서 뽑아요. 엔진이 찍는 문구를 정규식으로 읽어서, 문구가 바뀌면 빈 글이 돼요.
// 문장은 엔진이 머리말에 남기는 것(역할 스크립트의 「한 일: 」 줄)과 같은 말로 맞춰요

function last(lines: readonly string[], pattern: RegExp): string | undefined {
  return lines.reduce((found: string | undefined, line: string): string | undefined => pattern.exec(line)?.[1] ?? found, undefined);
}

function didWork(lines: readonly string[]): string {
  if (lines.some((line: string): boolean => line.startsWith("변경 없음"))) {
    return "살펴봤지만 코드는 바꾸지 않았어요.";
  }
  const commits: number = commitsOf(lines).length;
  if (commits === 0) {
    return "";
  }
  // Claude 가 고치거나 새로 쓴 파일. 같은 파일을 여러 번 고쳐도 한 번만 세요
  const files: number = new Set(lines.flatMap((line: string): string | [] => /^→ (?:Edit|Write)\s+(\S+)/.exec(line)?.[1] ?? [])).size;
  const pull: string | undefined = last(lines, /^PR #(\d+) 생성됨/);
  const pushed: boolean = lines.some((line: string): boolean => /^To https?:\/\//.test(line));
  return [
    `${files === 0 ? "" : `파일 ${files}개를 고쳐 `}커밋 ${commits}개를 만들었어요.`,
    pull !== undefined ? `PR #${pull} 을 열었어요.` : pushed ? "PR 에 올렸어요." : "",
  ].filter((part: string): boolean => part !== "").join(" ");
}

function didTest(lines: readonly string[]): string {
  const exitCode: string | undefined = last(lines, /^테스트 명령 종료 코드: (\d+)/);
  // 테스트 명령이 실패하면 테스터의 판정과 상관없이 실패예요
  const verdict: string | undefined = exitCode !== undefined && exitCode !== "0" ? "FAILED" : last(lines, /^VERDICT:\s*(\S+)/);
  if (verdict === undefined) {
    return "";
  }
  const wrote: string = lines.some((line: string): boolean => /테스트 쓰기 — 사람이 push 한/.test(line)) ? "테스트를 돌" : "테스트를 쓰고 돌";
  const passed: string | undefined = last(lines, /^ℹ pass (\d+)/);
  const reason: string = last(lines, /^REASON:\s*(.+)$/) ?? "";
  if (verdict === "PASSED") {
    // 까닭 줄이 없던 옛 로그는 통과한 테스트 수를 대신 적어요
    return `${wrote}려 통과시켰어요. ${reason || (passed === undefined ? "" : `테스트 ${passed}개가 통과했어요.`)}`.trim();
  }
  return verdict === "FAILED" ? `${wrote}렸는데 통과하지 못했어요. ${reason}`.trim() : `테스트를 끝까지 돌리지 못했어요. ${reason}`.trim();
}

function didReview(lines: readonly string[]): string {
  const verdict: string | undefined = last(lines, /^VERDICT:\s*(\S+)/);
  if (verdict === undefined) {
    return "";
  }
  const reason: string = last(lines, /^REASON:\s*(.+)$/) ?? "";
  if (verdict === "APPROVED") {
    return `바뀐 코드를 읽고 고칠 점 없이 통과시켰어요. ${reason}`.trim();
  }
  if (verdict !== "CHANGES_REQUESTED") {
    return `바뀐 코드를 읽었지만 통과인지 판단하지 못했어요. ${reason}`.trim();
  }
  const findings: number = countFindings(lines) ?? 0;
  return `바뀐 코드를 읽고 ${findings === 0 ? "고칠 점을" : `고칠 점 ${findings}개를`} 찾았어요. ${reason}`.trim();
}

function didDispatch(lines: readonly string[]): string {
  const started: string[] = lines.flatMap((line: string): string | [] => /^issue #(\d+):? 착수/.exec(line)?.[1] ?? []);
  const asked: number = lines.filter((line: string): boolean => line.includes("질문했어요")).length;
  const parts: string[] = [
    started.length === 0 ? "" : `이슈 ${started.map((number: string): string => `#${number}`).join(", ")} 를 일꾼에게 맡겼어요.`,
    asked === 0 ? "" : `이슈 ${asked}개에 완료 기준을 물었어요.`,
  ].filter((part: string): boolean => part !== "");
  if (parts.length > 0) {
    return parts.join(" ");
  }
  const seen: string | undefined = last(lines, /^검사 (\d+)건/);
  if (seen === undefined) {
    return "";
  }
  return seen === "0" ? "맡길 이슈가 없었어요." : `이슈 ${seen}개를 살펴봤지만 새로 맡길 것은 없었어요.`;
}

/** 줄에서 찾을 말과, 그 줄이 뜻하는 문장을 만드는 함수입니다. */
type WatchAction = readonly [RegExp, (pull: string) => string];

// 지켜보기가 PR 하나에 남기는 줄과 그 뜻이에요. 위에서부터 먼저 맞는 것을 써요
const WATCH_ACTIONS: readonly WatchAction[] = [
  [/병합했어요/, (pull: string): string => `PR #${pull} 이 자동 검사를 통과해 병합했어요.`],
  [/병합하지 못했어요/, (pull: string): string => `PR #${pull} 을 병합하지 못해 사람에게 넘겼어요.`],
  [/멈춤/, (pull: string): string => `PR #${pull} 은 자동 검사가 계속 실패해 사람에게 넘겼어요.`],
  [/고치기 요청/, (pull: string): string => `PR #${pull} 의 자동 검사가 실패해 일꾼에게 고쳐 달라고 했어요.`],
  [/claude-passed 를 붙여요/, (pull: string): string => `PR #${pull} 이 자동 검사를 통과해 사람이 병합하도록 넘겼어요.`],
  [/CI pending|다음에 봐요/, (pull: string): string => `PR #${pull} 의 자동 검사가 끝나기를 기다렸어요.`],
];

function didWatch(lines: readonly string[]): string {
  // PR 마다 마지막으로 맞은 줄 하나만 남겨요
  const byPull: Map<string, string> = new Map();
  for (const line of lines) {
    const pull: string | undefined = /^(?:⚠ )?PR #(\d+)/.exec(line)?.[1];
    const action: WatchAction | null = pull === undefined ? null : WATCH_ACTIONS.find(([pattern]: WatchAction): boolean => pattern.test(line)) ?? null;
    if (pull !== undefined && action !== null) {
      byPull.set(pull, action[1](pull));
    }
  }
  if (byPull.size > 0) {
    return [...byPull.values()].join(" ");
  }
  return lines.some((line: string): boolean => /^한도 라벨 0건, CI 대기\S* 0건을 봐요/.test(line)) ? "지켜볼 PR 이 없었어요." : "";
}

function didCleanup(lines: readonly string[]): string {
  const done: string[] = lines.flatMap((line: string): string[] => {
    const match: RegExpExecArray | null = /^(issue|PR) #(\d+).*(닫았어요|지웠어요)/.exec(line);
    if (match === null) {
      return [];
    }
    return [match[1] === "issue" ? `일이 끝난 이슈 #${match[2]} 를 닫았어요.` : `이슈가 닫힌 PR #${match[2]} 을 닫았어요.`];
  });
  if (done.length > 0) {
    return done.join(" ");
  }
  return lines.some((line: string): boolean => line.startsWith("정리할 것이 없어요")) ? "끝난 일이 없어 정리한 것이 없어요." : "";
}

function didEval(lines: readonly string[]): string {
  const skills: string[] = lines.flatMap((line: string): string | [] => /^## 🧪 Eval — (\S+)/.exec(line)?.[1] ?? []);
  if (skills.length === 0) {
    return "";
  }
  // 표의 전체 줄: 「| **전체** | 80% | **80%** | ±0 |」
  const score: string | undefined = skills.length === 1 ? last(lines, /^\| \*\*전체\*\* \| [^|]+ \| \*\*([^*]+)\*\*/) : undefined;
  const failed: boolean = lines.some((line: string): boolean => line.startsWith("❌"));
  return `스킬 ${skills.join(", ")} 을 채점했어요.${score === undefined ? "" : ` 점수는 ${score} 예요.`} ${failed ? "기준에 못 미쳤어요." : "기준을 지켰어요."}`;
}

function didWorkspace(lines: readonly string[]): string {
  if (lines.some((line: string): boolean => /^── 3\/3 정리 — 변경 버리기/.test(line))) {
    return "대화로 이슈 초안을 다듬었어요.";
  }
  const commits: number = commitsOf(lines).length;
  if (commits > 0) {
    return `대화에서 부탁받은 대로 고쳐 커밋 ${commits}개를 만들었어요.`;
  }
  return lines.some((line: string): boolean => line.startsWith("✅ 완료")) ? "대화에 답했고 코드는 바꾸지 않았어요." : "";
}

const DID: Record<RoleKey, (lines: readonly string[]) => string> = {
  [RoleKey.WORK]: didWork,
  [RoleKey.TEST]: didTest,
  [RoleKey.REVIEW]: didReview,
  [RoleKey.DISPATCH]: didDispatch,
  [RoleKey.WATCH]: didWatch,
  [RoleKey.CLEANUP]: didCleanup,
  [RoleKey.EVAL]: didEval,
  [RoleKey.WORKSPACE]: didWorkspace,
};

/**
 * 이 실행에서 역할이 한 일을 쉬운 한 문장으로 돌려줘요. 예: 「파일 3개를 고쳐 커밋 2개를 만들었어요. PR #36 을 열었어요.」
 * 엔진이 머리말에 남긴 문장(did=)이 있으면 그것을, 없는 옛 로그는 본문에서 뽑아요. 뽑지 못하면 빈 글이에요.
 *
 * @param header - 로그 머리말. 못 읽었으면 null.
 * @param role - 머리말의 역할. 머리말이 없으면 파일 경로의 역할.
 * @param lines - 머리말을 뗀 줄.
 */
export function didOfLog(header: LogHeader | null, role: string, lines: readonly string[]): string {
  return header?.did ?? DID[role as RoleKey]?.(lines) ?? "";
}
