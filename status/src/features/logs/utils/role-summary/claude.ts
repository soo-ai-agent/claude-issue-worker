import { findLastValue, getLastLine, makeCommitFact, makeToolErrorFact, readCommitTitles, readValues } from "@/features/logs/utils/role-summary/shared";
import type { RoleSummary } from "@/features/logs/utils/role-summary/shared";
import type { LogFact } from "@/features/logs/types";
import { StatusTone } from "@/types/shared";

// 예: 「💬 테스트가 모두 통과해 커밋까지 마쳤어요.」
const SAID_PATTERN = /^💬 (.+)$/;
// 예: 「To https://github.com/…」, 「✅ 완료 …」, 「── 2/4 계획」
const NOISE_LINE_PATTERN = /^(remote:|To https?:\/\/|\s|branch '|✅ 완료|── )/;
// 예: 「## 🧪 Eval — code-reviewer」
const EVAL_SKILL_PATTERN = /^## 🧪 Eval — (\S+)/;
// 예: 「| **전체** | 80% | **90%** | +10%p |」 → 90%
const EVAL_TOTAL_SCORE_PATTERN = /^\| \*\*전체\*\* \| [^|]+ \| \*\*([^*]+)\*\*/;

const MARKDOWN_MARKS = /[`*#]/g;
const SPACES = /\s+/g;

const MAX_SAID_LENGTH = 28;

export function makeClaudeSummary(lines: string[]): RoleSummary {
  const callCount = lines.filter((line) => line.startsWith("✅ 완료")).length;
  const toolCount = lines.filter((line) => line.startsWith("→ ")).length;
  const commitTitles = readCommitTitles(lines);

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
  const lastSaidText = makeShortText(findLastValue(lines, SAID_PATTERN) ?? "");
  if (lastSaidText !== "") {
    results.push(lastSaidText);
  }
  if (results.length > 0) {
    return { facts, handoff: results.join(" · ") };
  }
  const usefulLines = lines.filter((line) => !NOISE_LINE_PATTERN.test(line));
  return { facts, handoff: getLastLine(usefulLines) };
}

function makeShortText(text: string): string {
  const withoutMarks = text.replace(MARKDOWN_MARKS, "");
  const oneLine = withoutMarks.replace(SPACES, " ");
  const plain = oneLine.replace(/…$/, "").trim();
  if (plain.length <= MAX_SAID_LENGTH) {
    return plain;
  }
  return `${plain.slice(0, MAX_SAID_LENGTH).trimEnd()}…`;
}

export function makeEvalDoneText(lines: string[]): string {
  const skills = readValues(lines, EVAL_SKILL_PATTERN);
  if (skills.length === 0) {
    return "";
  }
  const sentences = [`스킬 ${skills.join(", ")} 을 채점했어요.`];
  const score = skills.length === 1 ? findLastValue(lines, EVAL_TOTAL_SCORE_PATTERN) : null;
  if (score !== null) {
    sentences.push(`점수는 ${score} 예요.`);
  }
  const hasFailed = lines.some((line) => line.startsWith("❌"));
  sentences.push(hasFailed ? "기준에 못 미쳤어요." : "기준을 지켰어요.");
  return sentences.join(" ");
}

export function makeWorkspaceDoneText(lines: string[]): string {
  if (lines.some((line) => line.startsWith("── 3/3 정리 — 변경 버리기"))) {
    return "대화로 이슈 초안을 다듬었어요.";
  }
  const commitCount = readCommitTitles(lines).length;
  if (commitCount > 0) {
    return `대화에서 부탁받은 대로 고쳐 커밋 ${commitCount}개를 만들었어요.`;
  }
  const hasAnswered = lines.some((line) => line.startsWith("✅ 완료"));
  return hasAnswered ? "대화에 답했고 코드는 바꾸지 않았어요." : "";
}
