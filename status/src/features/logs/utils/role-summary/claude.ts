import { type RoleSummary, findLastValue, getLastLine, makeCommitFact, makeToolErrorFact, readCommitTitles, readValues } from "@/features/logs/utils/role-summary/shared";
import type { LogFact } from "@/features/logs/types/log-fact";
import { StatusTone } from "@/types/status-tone";

// 예: 「💬 테스트가 모두 통과해 커밋까지 마쳤어요.」
const SAID_PATTERN: RegExp = /^💬 (.+)$/;
// 예: 「To https://github.com/…」, 「✅ 완료 …」, 「── 2/4 계획」
const NOISE_LINE_PATTERN: RegExp = /^(remote:|To https?:\/\/|\s|branch '|✅ 완료|── )/;
// 예: 「## 🧪 Eval — code-reviewer」
const EVAL_SKILL_PATTERN: RegExp = /^## 🧪 Eval — (\S+)/;
// 예: 「| **전체** | 80% | **90%** | +10%p |」 → 90%
const EVAL_TOTAL_SCORE_PATTERN: RegExp = /^\| \*\*전체\*\* \| [^|]+ \| \*\*([^*]+)\*\*/;

const MARKDOWN_MARKS: RegExp = /[`*#]/g;
const SPACES: RegExp = /\s+/g;

const MAX_SAID_LENGTH: number = 28;

export function makeClaudeSummary(lines: readonly string[]): RoleSummary {
  const callCount: number = lines.filter((line: string): boolean => line.startsWith("✅ 완료")).length;
  const toolCount: number = lines.filter((line: string): boolean => line.startsWith("→ ")).length;
  const commitTitles: string[] = readCommitTitles(lines);

  const facts: LogFact[] = [
    { label: "Claude 호출", value: `${callCount}번`, tone: StatusTone.IDLE },
    { label: "도구 호출", value: `${toolCount}번`, tone: StatusTone.IDLE },
  ];
  if (commitTitles.length > 0) {
    facts.push(makeCommitFact(commitTitles));
  }
  facts.push(makeToolErrorFact(lines));

  const results: string[] = [];
  if (commitTitles.length > 0) {
    results.push(`커밋 ${commitTitles.length}개`);
  }
  const lastSaidText: string = makeShortText(findLastValue(lines, SAID_PATTERN) ?? "");
  if (lastSaidText !== "") {
    results.push(lastSaidText);
  }
  if (results.length > 0) {
    return { facts, handoff: results.join(" · ") };
  }
  const usefulLines: string[] = lines.filter((line: string): boolean => !NOISE_LINE_PATTERN.test(line));
  return { facts, handoff: getLastLine(usefulLines) };
}

function makeShortText(text: string): string {
  const withoutMarks: string = text.replace(MARKDOWN_MARKS, "");
  const oneLine: string = withoutMarks.replace(SPACES, " ");
  const plain: string = oneLine.replace(/…$/, "").trim();
  if (plain.length <= MAX_SAID_LENGTH) {
    return plain;
  }
  return `${plain.slice(0, MAX_SAID_LENGTH).trimEnd()}…`;
}

export function makeEvalDoneText(lines: readonly string[]): string {
  const skills: string[] = readValues(lines, EVAL_SKILL_PATTERN);
  if (skills.length === 0) {
    return "";
  }
  const sentences: string[] = [`스킬 ${skills.join(", ")} 을 채점했어요.`];
  const score: string | null = skills.length === 1 ? findLastValue(lines, EVAL_TOTAL_SCORE_PATTERN) : null;
  if (score !== null) {
    sentences.push(`점수는 ${score} 예요.`);
  }
  const hasFailed: boolean = lines.some((line: string): boolean => line.startsWith("❌"));
  sentences.push(hasFailed ? "기준에 못 미쳤어요." : "기준을 지켰어요.");
  return sentences.join(" ");
}

export function makeWorkspaceDoneText(lines: readonly string[]): string {
  if (lines.some((line: string): boolean => line.startsWith("── 3/3 정리 — 변경 버리기"))) {
    return "대화로 이슈 초안을 다듬었어요.";
  }
  const commitCount: number = readCommitTitles(lines).length;
  if (commitCount > 0) {
    return `대화에서 부탁받은 대로 고쳐 커밋 ${commitCount}개를 만들었어요.`;
  }
  const hasAnswered: boolean = lines.some((line: string): boolean => line.startsWith("✅ 완료"));
  return hasAnswered ? "대화에 답했고 코드는 바꾸지 않았어요." : "";
}
