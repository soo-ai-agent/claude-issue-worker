// 정해진 결과 줄 없이 Claude 를 부르기만 하는 실행(대화로 작업, 스킬 채점, 모르는 역할)의 로그에서 요약을 뽑는다
import {
  type RoleSummary,
  findLastValue,
  getLastLine,
  makeCommitFact,
  makeToolErrorFact,
  readCommitTitles,
  readValues,
} from "@/features/logs/utils/role-summary/shared";
import type { LogFact } from "@/features/logs/types";
import { StatusTone } from "@/types/shared";

// 예: 「💬 테스트가 모두 통과해 커밋까지 마쳤어요.」
const SAID_PATTERN = /^💬 (.+)$/;
// git 의 출력, 빈칸으로 시작하는 줄, 호출이 끝난 줄, 단계 제목. 마지막에 한 일을 찾을 때 건너뛴다
const NOISE_LINE_PATTERN = /^(remote:|To https?:\/\/|\s|branch '|✅ 완료|── )/;
// 예: 「## 🧪 Eval — code-reviewer」
const EVAL_SKILL_PATTERN = /^## 🧪 Eval — (\S+)/;
// 점수 표의 합계 줄에서 굵게 적은 지금 점수를 읽는다. 예: 「| **전체** | 80% | **90%** | +10%p |」 → 90%
const EVAL_TOTAL_SCORE_PATTERN = /^\| \*\*전체\*\* \| [^|]+ \| \*\*([^*]+)\*\*/;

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

// 마크다운 기호를 지우고 한 줄로 줄인다
function makeShortText(text: string): string {
  const withoutMarks = text.replace(/[`*#]/g, "");
  const oneLine = withoutMarks.replace(/\s+/g, " ");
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
  // 스킬이 여럿이면 점수도 여럿이라 적지 않는다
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
