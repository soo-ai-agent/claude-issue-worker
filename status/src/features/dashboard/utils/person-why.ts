import { PersonCause } from "@/features/dashboard/types/person-cause";
import { isReviewComment, isStopComment } from "@/features/dashboard/utils/work-rounds";
import { isTestComment } from "@/utils/comment-kind";
import type { Comment } from "@/types/github/comment";

export interface PersonWhy {
  readonly text: string | null;
  readonly itemsTitle: string;
  readonly items: readonly string[];
  readonly more: number;
  readonly tab: string | null;
  readonly url: string;
}

const MAX_ITEMS: number = 3;
const MAX_ITEM_LENGTH: number = 160;

const WHY_LINE: RegExp = /^- \*\*왜\*\*: (.+)$/m;
const POINTS_ELSEWHERE: RegExp = /[^.]*바로 위[^.]*\.?/g;
const VERDICT_NOTE: RegExp = /\s*\(판정: [A-Z_]*\)/g;
const LIST_ITEM: RegExp = /^(?:[-*]|\d+\.)\s+(.+)$/;
const TABLE_DIVIDER: RegExp = /^\|[\s:|-]+\|$/;
const NOTHING: RegExp = /^["“]?없음["”]?\.?$/;
const BOLD: RegExp = /\*\*/g;
const HEADING: RegExp = /^## /m;

const NOT_CHECKED: string = "➖";
const NOT_PASSED: string = "❌";

export function whyLineOfStopComment(body: string): string | null {
  const line: string | undefined = WHY_LINE.exec(body)?.[1];
  if (line === undefined) {
    return null;
  }
  const text: string = line.replace(POINTS_ELSEWHERE, "").replace(VERDICT_NOTE, "").trim();
  return text === "" ? null : text;
}

function sectionOf(body: string, title: string): string {
  const start: number = body.indexOf(`## ${title}`);
  if (start < 0) {
    return "";
  }
  const rest: string = body.slice(start).split("\n").slice(1).join("\n");
  const end: number = rest.search(HEADING);
  return end < 0 ? rest : rest.slice(0, end);
}

function listItems(section: string): string[] {
  return section.split("\n")
    .map((line: string): string | undefined => LIST_ITEM.exec(line)?.[1].trim())
    .filter((item: string | undefined): item is string => item !== undefined && !NOTHING.test(item));
}

function criteriaWith(section: string, mark: string): string[] {
  return section.split("\n")
    .filter((line: string): boolean => line.startsWith("|") && !TABLE_DIVIDER.test(line.trim()))
    .map((line: string): string[] => line.split("|").slice(1, -1).map((cell: string): string => cell.trim()))
    .filter((cells: string[]): boolean => cells.length >= 2 && cells[1].includes(mark))
    .map((cells: string[]): string => (cells[2] === undefined || cells[2] === "" ? cells[0] : `${cells[0]} — ${cells[2]}`));
}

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

const OLD_CI_NAMES: RegExp = /\(([^)]+)\)/;
const OLD_FILES: RegExp = /: (.+)$/;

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
