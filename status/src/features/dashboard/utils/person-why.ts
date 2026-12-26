import { PersonCause } from "@/features/dashboard/types/person-cause";
import { isReviewComment, isStopComment } from "@/features/dashboard/utils/work-rounds";
import { isTestComment } from "@/utils/comment-kind";
import type { Comment } from "@/types/github/comment";

// 부탁의 대상과 「왜 멈췄나요」에 보여 줄 구체적인 까닭을 엔진이 남긴 코멘트와 역할의 결과 보고에서 뽑는다.
// 규칙은 DESIGN.md 의 「사람이 확인해야 하는 일을 보여 줄 때」에 있다: 다른 곳을 가리키지 않고 까닭을 그 자리에 적는다.

/** 부탁의 대상과 멈춘 까닭입니다. 글과 항목은 GitHub 에서 온 값이라 화면이 데이터 색으로 그려요. */
export interface PersonWhy {
  // 까닭 한두 문장. 한 줄 마크다운. 없으면 null
  readonly text: string | null;
  // 부탁 문장에 넣을 대상. 예: 완료 기준 하나, 검사 이름, 남은 고칠 점의 수. 없으면 null
  readonly target: string | null;
  // target 말고 더 있는 대상 수
  readonly others: number;
  // 사람이 돌려 볼 명령. 엔진이 확인하지 못한 완료 기준에 적힌 것
  readonly commands: readonly string[];
  // 항목 위의 이름표. 예: "확인하지 못한 것"
  readonly itemsTitle: string;
  // 부탁의 대상이 되는 항목. commands 에 담은 것은 빼고 앞의 몇 줄만 담는다
  readonly items: readonly string[];
  // items 에 담지 않은 항목 수
  readonly more: number;
  // 「전체 보기」가 가는 이슈 화면의 탭. 탭이 없으면 null 이고 url 로 간다
  readonly tab: string | null;
  // 까닭을 뽑은 코멘트의 GitHub 주소
  readonly url: string;
}

// ponytail: 항목은 앞의 세 줄, 한 줄은 160자까지. 나머지는 「전체 보기」로 본다
const MAX_ITEMS: number = 3;
const MAX_ITEM_LENGTH: number = 160;
// 부탁 문장 안에 넣는 대상은 문장이 길어지지 않게 더 짧게 자른다
const MAX_TARGET_LENGTH: number = 60;

const WHY_LINE: RegExp = /^- \*\*왜\*\*: (.+)$/m;
// 다른 곳을 가리키는 문장과 판정 낱말은 까닭이 아니라서 뺀다. 예: "무엇을 못 했는지는 바로 위 테스트 결과에 있어요."
const POINTS_ELSEWHERE: RegExp = /[^.]*바로 위[^.]*\.?/g;
const VERDICT_NOTE: RegExp = /\s*\(판정: [A-Z_]*\)/g;
const LIST_ITEM: RegExp = /^(?:[-*]|\d+\.)\s+(.+)$/;
const TABLE_DIVIDER: RegExp = /^\|[\s:|-]+\|$/;
const NOTHING: RegExp = /^["“]?없음["”]?\.?$/;
const BOLD: RegExp = /\*\*/g;
const HEADING: RegExp = /^## /m;

// 완료 기준에 적힌 명령. 이름만 적은 코드(`getTotal`)와 가르려고 명령으로 시작하는 것만 읽는다
const COMMAND: RegExp = /`((?:cd|npm|npx|pnpm|yarn|node|python3?|pytest|make|go|cargo|bash|sh) [^`]+)`/;

// [완료 기준, 어떻게 확인했나]
type Criterion = readonly [string, string];

const NOT_CHECKED: string = "➖";
const NOT_PASSED: string = "❌";

/**
 * 멈춤 코멘트의 「왜」 줄에서 까닭을 돌려줍니다. 다른 곳을 가리키는 문장은 빼요.
 *
 * @param body - 엔진이 남긴 ⚠️ 코멘트 본문.
 * @returns 까닭 한두 문장. 「왜」 줄이 없거나 다른 곳만 가리키면 null.
 */
export function whyLineOfStopComment(body: string): string | null {
  const line: string | undefined = WHY_LINE.exec(body)?.[1];
  if (line === undefined) {
    return null;
  }
  const text: string = line.replace(POINTS_ELSEWHERE, "").replace(VERDICT_NOTE, "").trim();
  return text === "" ? null : text;
}

/** 보고에서 `## 제목` 아래, 다음 `## ` 앞까지의 글을 돌려줍니다. 그 제목이 없으면 빈 글이에요. */
function sectionOf(body: string, title: string): string {
  const start: number = body.indexOf(`## ${title}`);
  if (start < 0) {
    return "";
  }
  const rest: string = body.slice(start).split("\n").slice(1).join("\n");
  const end: number = rest.search(HEADING);
  return end < 0 ? rest : rest.slice(0, end);
}

/** 절의 맨 바깥 목록 항목입니다. 들여 쓴 항목과 "없음"은 빼요. */
function listItems(section: string): string[] {
  return section.split("\n")
    .map((line: string): string | undefined => LIST_ITEM.exec(line)?.[1].trim())
    .filter((item: string | undefined): item is string => item !== undefined && !NOTHING.test(item));
}

/** 「완료 기준별 결과」 표에서 결과 칸에 그 표시가 있는 줄을 [완료 기준, 어떻게 확인했나] 로 돌려줍니다. */
function criteriaWith(section: string, mark: string): Criterion[] {
  return section.split("\n")
    .filter((line: string): boolean => line.startsWith("|") && !TABLE_DIVIDER.test(line.trim()))
    .map((line: string): string[] => line.split("|").slice(1, -1).map((cell: string): string => cell.trim()))
    .filter((cells: string[]): boolean => cells.length >= 2 && cells[1].includes(mark))
    .map((cells: string[]): Criterion => [cells[0], cells[2] ?? ""]);
}

/** 절의 첫 문단 한 줄입니다. 테스터는 「완료 기준별 결과」의 첫 줄에 몇 개가 통과했는지 적어요. */
function firstLineOf(section: string): string | null {
  const line: string | undefined = section.split("\n").map((part: string): string => part.trim())
    .find((part: string): boolean => part !== "" && !part.startsWith("|"));
  return line === undefined || NOTHING.test(line) ? null : line;
}

function cut(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

/** 부탁 문장에 넣을 대상으로 다듬습니다. 문장 안에 들어가므로 코드 표시와 끝의 마침표를 빼요. */
export function targetOf(item: string): string {
  return cut(item.replaceAll("`", "").replace(BOLD, "").replace(/\.$/, ""), MAX_TARGET_LENGTH);
}

interface WhyParts {
  readonly text: string | null;
  readonly tab?: string;
  readonly target?: string | null;
  readonly others?: number;
  readonly commands?: readonly string[];
  readonly itemsTitle?: string;
  readonly items?: readonly string[];
}

function why(source: Comment, { text, tab, target = null, others = 0, commands = [], itemsTitle = "", items = [] }: WhyParts): PersonWhy | null {
  if (text === null && target === null && items.length === 0) {
    return null;
  }
  return {
    text: text,
    target: target,
    others: others,
    commands: commands,
    itemsTitle: itemsTitle,
    items: items.slice(0, MAX_ITEMS).map((item: string): string => cut(item, MAX_ITEM_LENGTH)),
    more: Math.max(0, items.length - MAX_ITEMS),
    tab: tab ?? null,
    url: source.html_url,
  };
}

const CRITERIA_TITLE: string = "완료 기준별 결과";

/** 확인하지 못한 완료 기준은 사람이 대신 확인할 것이라 완료 기준만 보여 주고, 명령이 적혀 있으면 그대로 돌려 보게 명령을 뽑아요. */
function whyOfUnchecked(stopText: string | null, source: Comment, comments: readonly Comment[]): PersonWhy | null {
  const report: Comment | undefined = comments.findLast(isTestComment);
  if (report === undefined) {
    return why(source, { text: stopText });
  }
  const section: string = sectionOf(report.body, CRITERIA_TITLE);
  const criteria: string[] = criteriaWith(section, NOT_CHECKED).map(([criterion]: Criterion): string => criterion);
  // 누구나 코멘트를 쓸 수 있는 저장소도 있다. 돌려 보라고 권하는 명령은 엔진(봇)이 남긴 보고에서만 뽑는다
  const commandOf = (criterion: string): string | null => (report.user?.type === "Bot" ? COMMAND.exec(criterion)?.[1] ?? null : null);
  return why(report, {
    text: stopText ?? firstLineOf(section),
    tab: "test",
    target: criteria.length === 0 ? null : targetOf(criteria[0]),
    others: Math.max(0, criteria.length - 1),
    commands: criteria.map(commandOf).filter((command: string | null): command is string => command !== null),
    itemsTitle: "직접 확인할 것",
    items: criteria.filter((criterion: string): boolean => commandOf(criterion) === null),
  });
}

function whyOfFailedTest(stopText: string | null, source: Comment, comments: readonly Comment[]): PersonWhy | null {
  const report: Comment | undefined = comments.findLast(isTestComment);
  if (report === undefined) {
    return why(source, { text: stopText });
  }
  const section: string = sectionOf(report.body, CRITERIA_TITLE);
  const criteria: Criterion[] = criteriaWith(section, NOT_PASSED);
  return why(report, {
    text: stopText ?? firstLineOf(section),
    tab: "test",
    target: criteria.length === 0 ? null : targetOf(criteria[0][0]),
    others: Math.max(0, criteria.length - 1),
    itemsTitle: "통과하지 못한 것",
    items: criteria.length === 0
      ? listItems(sectionOf(report.body, "실패 원인"))
      : criteria.map(([criterion, how]: Criterion): string => (how === "" ? criterion : `${criterion} — ${how}`)),
  });
}

function whyOfReview(cause: PersonCause, stopText: string | null, source: Comment, comments: readonly Comment[]): PersonWhy | null {
  const report: Comment | undefined = comments.findLast(isReviewComment);
  if (report === undefined) {
    return why(source, { text: stopText });
  }
  if (cause === PersonCause.REVIEW_ROUNDS) {
    const points: string[] = listItems(sectionOf(report.body, "지적"));
    return why(report, { text: stopText, tab: "review", target: points.length === 0 ? null : `${points.length}`, itemsTitle: "남은 고칠 점", items: points });
  }
  const unseen: string[] = listItems(sectionOf(report.body, "확인하지 못한 것"));
  return why(report, { text: stopText, tab: "review", target: unseen.length === 0 ? null : targetOf(unseen[0]), others: Math.max(0, unseen.length - 1), itemsTitle: "직접 확인할 것", items: unseen });
}

// 검사 이름과 파일 이름은 멈춤 코멘트에 적혀 있다. 새 형식은 「왜」 줄에, 예전 형식은 첫 줄에 있다.
// 예: "통과하지 못한 검사가 남았어요(build, lint).", "...push 하지 않았어요: a.ts b.ts"
const CI_NAMES: RegExp = /\(([^)]+)\)/;
const FILES: RegExp = /: (.+?)(?:\. |$)/;

/**
 * 부탁의 대상과 멈춘 까닭을 뽑습니다. 까닭의 근거(확인하지 못한 것, 통과하지 못한 것, 남은 고칠 점, 검사 이름, 파일 이름)를
 * 역할의 결과 보고에서 찾고, 없으면 멈춤 코멘트의 「왜」 줄을 씁니다.
 *
 * @param cause - 좁힌 까닭.
 * @param source - 까닭을 가린 코멘트. 멈춤 코멘트이거나, 바꾼 것 없이 끝났으면 일꾼의 실행 결과.
 * @param comments - 이슈와 PR 의 코멘트. 오래된 것부터.
 * @returns 까닭. 아무것도 뽑지 못하면 null 이고, 화면은 코멘트 원문을 보여 줘요.
 */
export function personWhy(cause: PersonCause, source: Comment | null, comments: readonly Comment[]): PersonWhy | null {
  if (source === null) {
    return null;
  }
  if (cause === PersonCause.NO_CHANGE) {
    return why(source, { text: null, itemsTitle: "일꾼이 하지 못했다고 적은 것", items: listItems(sectionOf(source.body, "못 한 것")).map((item: string): string => item.replace(BOLD, "")) });
  }
  if (!isStopComment(source)) {
    return null;
  }
  const stopText: string | null = whyLineOfStopComment(source.body);
  const lineWithNames: string = stopText ?? source.body.split("\n")[0] ?? "";
  switch (cause) {
    case PersonCause.TEST_UNKNOWN:
      return whyOfUnchecked(stopText, source, comments);
    case PersonCause.TEST_ROUNDS:
    case PersonCause.TEST_BY_PERSON:
      return whyOfFailedTest(stopText, source, comments);
    case PersonCause.REVIEW_ROUNDS:
    case PersonCause.REVIEW_UNKNOWN:
      return whyOfReview(cause, stopText, source, comments);
    case PersonCause.CI_ROUNDS:
      return why(source, { text: stopText, tab: "pr", target: CI_NAMES.exec(lineWithNames)?.[1] ?? null });
    case PersonCause.FORBIDDEN_FILES:
      return why(source, { text: stopText, target: FILES.exec(lineWithNames)?.[1] ?? null });
    default:
      return why(source, { text: stopText });
  }
}
