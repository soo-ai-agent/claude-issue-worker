import { PersonCause } from "@/features/dashboard/types/person-cause";
import { isReviewComment, isStopComment } from "@/features/dashboard/utils/work-rounds";
import { isTestComment } from "@/utils/comment-kind";
import type { Comment } from "@/types/github/comment";

export interface PersonReason {
  readonly text: string | null;
  readonly itemsTitle: string;
  readonly items: readonly string[];
  readonly moreCount: number;
  readonly tab: string | null;
  readonly url: string;
}

const MAX_ITEMS: number = 3;
const MAX_ITEM_LENGTH: number = 160;

const WHY_LINE: RegExp = /^- \*\*왜\*\*: (.+)$/m;
const SENTENCE_POINTING_ABOVE: RegExp = /[^.]*바로 위[^.]*\.?/g;
const VERDICT_NOTE: RegExp = /\s*\(판정: [A-Z_]*\)/g;
const LIST_ITEM: RegExp = /^(?:[-*]|\d+\.)\s+(.+)$/;
const TABLE_DIVIDER: RegExp = /^\|[\s:|-]+\|$/;
const NOTHING: RegExp = /^["“]?없음["”]?\.?$/;
const BOLD_MARK: RegExp = /\*\*/g;
const HEADING: RegExp = /^## /m;

const NOT_CHECKED: string = "➖";
const NOT_PASSED: string = "❌";

export function findStopReason(body: string): string | null {
  const line: string | undefined = WHY_LINE.exec(body)?.[1];
  if (line === undefined) {
    return null;
  }
  const text: string = line.replace(SENTENCE_POINTING_ABOVE, "").replace(VERDICT_NOTE, "").trim();
  return text === "" ? null : text;
}

function getSectionText(body: string, title: string): string {
  const start: number = body.indexOf(`## ${title}`);
  if (start < 0) {
    return "";
  }
  const rest: string = body.slice(start).split("\n").slice(1).join("\n");
  const end: number = rest.search(HEADING);
  return end < 0 ? rest : rest.slice(0, end);
}

function getListItems(section: string): string[] {
  return section.split("\n")
    .map((line: string): string | undefined => LIST_ITEM.exec(line)?.[1].trim())
    .filter((item: string | undefined): item is string => item !== undefined && !NOTHING.test(item));
}

function getRowsWithMark(section: string, mark: string): string[] {
  return section.split("\n")
    .filter((line: string): boolean => line.startsWith("|") && !TABLE_DIVIDER.test(line.trim()))
    .map((line: string): string[] => line.split("|").slice(1, -1).map((cell: string): string => cell.trim()))
    .filter(([, result = ""]: string[]): boolean => result.includes(mark))
    .map(([criterion, , howChecked = ""]: string[]): string => howChecked === "" ? criterion : `${criterion} — ${howChecked}`);
}

function findFirstLine(section: string): string | null {
  const firstLine: string | undefined = section.split("\n")
    .map((line: string): string => line.trim())
    .find((line: string): boolean => line !== "" && !line.startsWith("|"));
  return firstLine === undefined || NOTHING.test(firstLine) ? null : firstLine;
}

function cutLongItem(item: string): string {
  return item.length > MAX_ITEM_LENGTH ? `${item.slice(0, MAX_ITEM_LENGTH)}…` : item;
}

function makePersonReason(comment: Comment, tab: string | null, text: string | null, itemsTitle: string, items: readonly string[]): PersonReason | null {
  if (text === null && items.length === 0) {
    return null;
  }
  return {
    text: text,
    itemsTitle: itemsTitle,
    items: items.slice(0, MAX_ITEMS).map(cutLongItem),
    moreCount: Math.max(0, items.length - MAX_ITEMS),
    tab: tab,
    url: comment.html_url,
  };
}

const RESULT_SECTION_TITLE: string = "완료 기준별 결과";

function findTestReason(mark: string, itemsTitle: string, stopText: string | null, stopComment: Comment, comments: readonly Comment[]): PersonReason | null {
  const report: Comment | undefined = comments.findLast(isTestComment);
  if (report === undefined) {
    return makePersonReason(stopComment, null, stopText, itemsTitle, []);
  }
  const resultSection: string = getSectionText(report.body, RESULT_SECTION_TITLE);
  const rows: string[] = getRowsWithMark(resultSection, mark);
  const isFailedRowMissing: boolean = mark === NOT_PASSED && rows.length === 0;
  const items: string[] = isFailedRowMissing ? getListItems(getSectionText(report.body, "실패 원인")) : rows;
  return makePersonReason(report, "test", stopText ?? findFirstLine(resultSection), itemsTitle, items);
}

function findReviewReason(section: string, itemsTitle: string, stopText: string | null, stopComment: Comment, comments: readonly Comment[]): PersonReason | null {
  const report: Comment | undefined = comments.findLast(isReviewComment);
  if (report === undefined) {
    return makePersonReason(stopComment, null, stopText, itemsTitle, []);
  }
  return makePersonReason(report, "review", stopText, itemsTitle, getListItems(getSectionText(report.body, section)));
}

const CI_NAMES_IN_OLD_STOP: RegExp = /\(([^)]+)\)/;
const FILES_IN_OLD_STOP: RegExp = /: (.+)$/;

function readOldStopItems(stopComment: Comment, pattern: RegExp, separator: string): string[] {
  const firstLine: string = stopComment.body.split("\n")[0];
  return pattern.exec(firstLine)?.[1].split(separator) ?? [];
}

export function findPersonReason(cause: PersonCause, reasonComment: Comment | null, comments: readonly Comment[]): PersonReason | null {
  if (reasonComment === null) {
    return null;
  }
  if (cause === PersonCause.NO_CHANGE) {
    const undoneItems: string[] = getListItems(getSectionText(reasonComment.body, "못 한 것")).map((item: string): string => item.replace(BOLD_MARK, ""));
    return makePersonReason(reasonComment, null, null, "일꾼이 하지 못했다고 적은 것", undoneItems);
  }
  if (!isStopComment(reasonComment)) {
    return null;
  }
  const stopText: string | null = findStopReason(reasonComment.body);
  switch (cause) {
    case PersonCause.TEST_UNKNOWN:
      return findTestReason(NOT_CHECKED, "확인하지 못한 것", stopText, reasonComment, comments);
    case PersonCause.TEST_ROUNDS:
    case PersonCause.TEST_BY_PERSON:
      return findTestReason(NOT_PASSED, "통과하지 못한 것", stopText, reasonComment, comments);
    case PersonCause.REVIEW_ROUNDS:
      return findReviewReason("지적", "남은 고칠 점", stopText, reasonComment, comments);
    case PersonCause.REVIEW_UNKNOWN:
      return findReviewReason("확인하지 못한 것", "확인하지 못한 것", stopText, reasonComment, comments);
    case PersonCause.CI_ROUNDS:
      return makePersonReason(reasonComment, "pr", stopText, "통과하지 못한 검사", stopText === null ? readOldStopItems(reasonComment, CI_NAMES_IN_OLD_STOP, ", ") : []);
    case PersonCause.FORBIDDEN_FILES:
      return makePersonReason(reasonComment, null, stopText, "손대려던 파일", stopText === null ? readOldStopItems(reasonComment, FILES_IN_OLD_STOP, " ") : []);
    default:
      return makePersonReason(reasonComment, null, stopText, "", []);
  }
}
