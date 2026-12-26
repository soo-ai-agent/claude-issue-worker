import { PersonCause } from "@/features/dashboard/types/person-cause";
import { isReviewComment, isStopComment } from "@/features/dashboard/utils/work-rounds";
import { isTestComment } from "@/utils/comment-kind";
import type { Comment } from "@/types/github/comment";

// 「왜」에 보여 줄 구체적인 까닭을 엔진이 남긴 코멘트와 역할의 결과 보고에서 뽑는다.
// 규칙은 DESIGN.md 의 「사람이 확인해야 하는 일을 보여 줄 때」에 있다: 다른 곳을 가리키지 않고 까닭을 그 자리에 적는다.

/** 「왜」 칸에 그릴 까닭입니다. 글과 항목은 GitHub 에서 온 값이라 화면이 데이터 색으로 그려요. */
export interface PersonWhy {
  // 까닭 한두 문장. 한 줄 마크다운. 없으면 null
  readonly text: string | null;
  // 항목 위의 이름표. 예: "확인하지 못한 것"
  readonly itemsTitle: string;
  // 근거가 되는 항목. 앞의 몇 줄만 담는다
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

const WHY_LINE: RegExp = /^- \*\*왜\*\*: (.+)$/m;
// 다른 곳을 가리키는 문장과 판정 낱말은 까닭이 아니라서 뺀다. 예: "무엇을 못 했는지는 바로 위 테스트 결과에 있어요."
const POINTS_ELSEWHERE: RegExp = /[^.]*바로 위[^.]*\.?/g;
const VERDICT_NOTE: RegExp = /\s*\(판정: [A-Z_]*\)/g;
const LIST_ITEM: RegExp = /^(?:[-*]|\d+\.)\s+(.+)$/;
const TABLE_DIVIDER: RegExp = /^\|[\s:|-]+\|$/;
const NOTHING: RegExp = /^["“]?없음["”]?\.?$/;
const BOLD: RegExp = /\*\*/g;
const HEADING: RegExp = /^## /m;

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

/** 「완료 기준별 결과」 표에서 결과 칸에 그 표시가 있는 줄을 "완료 기준 — 어떻게 확인했나" 로 돌려줍니다. */
function criteriaWith(section: string, mark: string): string[] {
  return section.split("\n")
    .filter((line: string): boolean => line.startsWith("|") && !TABLE_DIVIDER.test(line.trim()))
    .map((line: string): string[] => line.split("|").slice(1, -1).map((cell: string): string => cell.trim()))
    .filter((cells: string[]): boolean => cells.length >= 2 && cells[1].includes(mark))
    .map((cells: string[]): string => (cells[2] === undefined || cells[2] === "" ? cells[0] : `${cells[0]} — ${cells[2]}`));
}

/** 절의 첫 문단 한 줄입니다. 테스터는 「완료 기준별 결과」의 첫 줄에 몇 개가 통과했는지 적어요. */
function firstLineOf(section: string): string | null {
  const line: string | undefined = section.split("\n").map((part: string): string => part.trim())
    .find((part: string): boolean => part !== "" && !part.startsWith("|"));
  return line === undefined || NOTHING.test(line) ? null : line;
}

function why(source: Comment, tab: string | null, text: string | null, itemsTitle: string, items: readonly string[]): PersonWhy | null {
  if (text === null && items.length === 0) {
    return null;
  }
  return {
    text: text,
    itemsTitle: itemsTitle,
    items: items.slice(0, MAX_ITEMS).map((item: string): string =>
      item.length > MAX_ITEM_LENGTH ? `${item.slice(0, MAX_ITEM_LENGTH)}…` : item),
    more: Math.max(0, items.length - MAX_ITEMS),
    tab: tab,
    url: source.html_url,
  };
}

const CRITERIA_TITLE: string = "완료 기준별 결과";

function whyOfTest(mark: string, itemsTitle: string, stopText: string | null, source: Comment, comments: readonly Comment[]): PersonWhy | null {
  const report: Comment | undefined = comments.findLast(isTestComment);
  if (report === undefined) {
    return why(source, null, stopText, itemsTitle, []);
  }
  const criteria: string = sectionOf(report.body, CRITERIA_TITLE);
  const marked: string[] = criteriaWith(criteria, mark);
  const items: string[] = marked.length > 0 || mark === NOT_CHECKED ? marked : listItems(sectionOf(report.body, "실패 원인"));
  return why(report, "test", stopText ?? firstLineOf(criteria), itemsTitle, items);
}

function whyOfReview(section: string, itemsTitle: string, stopText: string | null, source: Comment, comments: readonly Comment[]): PersonWhy | null {
  const report: Comment | undefined = comments.findLast(isReviewComment);
  return report === undefined
    ? why(source, null, stopText, itemsTitle, [])
    : why(report, "review", stopText, itemsTitle, listItems(sectionOf(report.body, section)));
}

// 예전 멈춤 코멘트는 「왜」 줄 없이 첫 줄에 값을 적었다. 예: "CI 가 실패했어요(build, lint).", "...push 하지 않았어요: a.ts b.ts"
const OLD_CI_NAMES: RegExp = /\(([^)]+)\)/;
const OLD_FILES: RegExp = /: (.+)$/;

/**
 * 「왜」에 보여 줄 구체적인 까닭을 뽑습니다. 까닭의 근거(확인하지 못한 것, 통과하지 못한 것, 남은 고칠 점, 검사 이름, 파일 이름)를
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
    return why(source, null, null, "일꾼이 하지 못했다고 적은 것", listItems(sectionOf(source.body, "못 한 것")).map((item: string): string => item.replace(BOLD, "")));
  }
  if (!isStopComment(source)) {
    return null;
  }
  const stopText: string | null = whyLineOfStopComment(source.body);
  const firstLine: string = source.body.split("\n")[0] ?? "";
  switch (cause) {
    case PersonCause.TEST_UNKNOWN:
      return whyOfTest(NOT_CHECKED, "확인하지 못한 것", stopText, source, comments);
    case PersonCause.TEST_ROUNDS:
    case PersonCause.TEST_BY_PERSON:
      return whyOfTest(NOT_PASSED, "통과하지 못한 것", stopText, source, comments);
    case PersonCause.REVIEW_ROUNDS:
      return whyOfReview("지적", "남은 고칠 점", stopText, source, comments);
    case PersonCause.REVIEW_UNKNOWN:
      return whyOfReview("확인하지 못한 것", "확인하지 못한 것", stopText, source, comments);
    case PersonCause.CI_ROUNDS:
      return why(source, "pr", stopText, "통과하지 못한 검사", stopText === null ? (OLD_CI_NAMES.exec(firstLine)?.[1].split(", ") ?? []) : []);
    case PersonCause.FORBIDDEN_FILES:
      return why(source, null, stopText, "손대려던 파일", stopText === null ? (OLD_FILES.exec(firstLine)?.[1].split(" ") ?? []) : []);
    default:
      return why(source, null, stopText, "", []);
  }
}
