import { PersonCause } from "@/features/dashboard/types/person-cause";
import { isReviewComment, isStopComment } from "@/features/dashboard/utils/work-rounds";
import { isTestComment } from "@/utils/comment-kind";
import type { Comment } from "@/types/github/comment";

export interface PersonReason {
  text: string | null;
  itemsTitle: string;
  items: string[];
  moreCount: number;
  tab: string | null;
  url: string;
}

const MAX_ITEMS = 3;
const MAX_ITEM_LENGTH = 160;

const WHY_LINE = /^- \*\*왜\*\*: (.+)$/m;
const SENTENCE_POINTING_ABOVE = /[^.]*바로 위[^.]*\.?/g;
const VERDICT_NOTE = /\s*\(판정: [A-Z_]*\)/g;
const LIST_ITEM = /^(?:[-*]|\d+\.)\s+(.+)$/;
const TABLE_DIVIDER = /^\|[\s:|-]+\|$/;
const NOTHING = /^["“]?없음["”]?\.?$/;
const BOLD_MARK = /\*\*/g;
const HEADING = /^## /m;

const NOT_CHECKED = "➖";
const NOT_PASSED = "❌";

export function findStopReason(body: string): string | null {
  const line = WHY_LINE.exec(body)?.[1];
  if (line === undefined) {
    return null;
  }
  const text = line.replace(SENTENCE_POINTING_ABOVE, "").replace(VERDICT_NOTE, "").trim();
  return text === "" ? null : text;
}

function getSectionText(body: string, title: string): string {
  const start = body.indexOf(`## ${title}`);
  if (start < 0) {
    return "";
  }
  const rest = body.slice(start).split("\n").slice(1).join("\n");
  const end = rest.search(HEADING);
  return end < 0 ? rest : rest.slice(0, end);
}

function getListItems(section: string): string[] {
  return section
    .split("\n")
    .map((line) => LIST_ITEM.exec(line)?.[1].trim())
    .filter((item) => item !== undefined)
    .filter((item) => !NOTHING.test(item));
}

function getRowsWithMark(section: string, mark: string): string[] {
  return section
    .split("\n")
    .filter((line) => line.startsWith("|") && !TABLE_DIVIDER.test(line.trim()))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
    .filter(([, result = ""]) => result.includes(mark))
    .map(([criterion, , howChecked = ""]) =>
      howChecked === "" ? criterion : `${criterion} — ${howChecked}`,
    );
}

function findFirstLine(section: string): string | null {
  const firstLine = section
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line !== "" && !line.startsWith("|"));
  return firstLine === undefined || NOTHING.test(firstLine) ? null : firstLine;
}

function cutLongItem(item: string): string {
  return item.length > MAX_ITEM_LENGTH ? `${item.slice(0, MAX_ITEM_LENGTH)}…` : item;
}

function makePersonReason(
  comment: Comment,
  tab: string | null,
  text: string | null,
  itemsTitle: string,
  items: string[],
): PersonReason | null {
  if (text === null && items.length === 0) {
    return null;
  }
  return {
    text,
    itemsTitle,
    items: items.slice(0, MAX_ITEMS).map(cutLongItem),
    moreCount: Math.max(0, items.length - MAX_ITEMS),
    tab,
    url: comment.html_url,
  };
}

const RESULT_SECTION_TITLE = "완료 기준별 결과";

function findTestReason(
  mark: string,
  itemsTitle: string,
  stopText: string | null,
  stopComment: Comment,
  comments: Comment[],
): PersonReason | null {
  const report = comments.findLast(isTestComment);
  if (report === undefined) {
    return makePersonReason(stopComment, null, stopText, itemsTitle, []);
  }
  const resultSection = getSectionText(report.body, RESULT_SECTION_TITLE);
  const rows = getRowsWithMark(resultSection, mark);
  const isFailedRowMissing = mark === NOT_PASSED && rows.length === 0;
  const items = isFailedRowMissing ? getListItems(getSectionText(report.body, "실패 원인")) : rows;
  return makePersonReason(
    report,
    "test",
    stopText ?? findFirstLine(resultSection),
    itemsTitle,
    items,
  );
}

function findReviewReason(
  section: string,
  itemsTitle: string,
  stopText: string | null,
  stopComment: Comment,
  comments: Comment[],
): PersonReason | null {
  const report = comments.findLast(isReviewComment);
  if (report === undefined) {
    return makePersonReason(stopComment, null, stopText, itemsTitle, []);
  }
  return makePersonReason(
    report,
    "review",
    stopText,
    itemsTitle,
    getListItems(getSectionText(report.body, section)),
  );
}

const CI_NAMES_IN_OLD_STOP = /\(([^)]+)\)/;
const FILES_IN_OLD_STOP = /: (.+)$/;

function readOldStopItems(stopComment: Comment, pattern: RegExp, separator: string): string[] {
  const firstLine = stopComment.body.split("\n")[0];
  return pattern.exec(firstLine)?.[1].split(separator) ?? [];
}

export function findPersonReason(
  cause: PersonCause,
  reasonComment: Comment | null,
  comments: Comment[],
): PersonReason | null {
  if (reasonComment === null) {
    return null;
  }
  if (cause === PersonCause.NO_CHANGE) {
    const undoneItems = getListItems(getSectionText(reasonComment.body, "못 한 것")).map((item) =>
      item.replace(BOLD_MARK, ""),
    );
    return makePersonReason(reasonComment, null, null, "일꾼이 하지 못했다고 적은 것", undoneItems);
  }
  if (!isStopComment(reasonComment)) {
    return null;
  }
  const stopText = findStopReason(reasonComment.body);
  switch (cause) {
    case PersonCause.TEST_UNKNOWN:
      return findTestReason(NOT_CHECKED, "확인하지 못한 것", stopText, reasonComment, comments);
    case PersonCause.TEST_ROUNDS:
    case PersonCause.TEST_BY_PERSON:
      return findTestReason(NOT_PASSED, "통과하지 못한 것", stopText, reasonComment, comments);
    case PersonCause.REVIEW_ROUNDS:
      return findReviewReason("지적", "남은 고칠 점", stopText, reasonComment, comments);
    case PersonCause.REVIEW_UNKNOWN:
      return findReviewReason(
        "확인하지 못한 것",
        "확인하지 못한 것",
        stopText,
        reasonComment,
        comments,
      );
    case PersonCause.CI_ROUNDS:
      return makePersonReason(
        reasonComment,
        "pr",
        stopText,
        "통과하지 못한 검사",
        stopText === null ? readOldStopItems(reasonComment, CI_NAMES_IN_OLD_STOP, ", ") : [],
      );
    case PersonCause.FORBIDDEN_FILES:
      return makePersonReason(
        reasonComment,
        null,
        stopText,
        "손대려던 파일",
        stopText === null ? readOldStopItems(reasonComment, FILES_IN_OLD_STOP, " ") : [],
      );
    default:
      return makePersonReason(reasonComment, null, stopText, "", []);
  }
}
