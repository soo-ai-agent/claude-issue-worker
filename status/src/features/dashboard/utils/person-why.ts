import type { FailedTest } from "@/features/tests/types";
import { PersonCause } from "@/features/dashboard/types";
import { getFirstLine } from "@/features/dashboard/utils/comment-title";
import { readCriteriaWithMark, readFailedTests } from "@/features/tests/utils/test-report";
import type { Comment } from "@/types/github";
import { isReviewComment, isTestComment } from "@/utils/comment-kind";
import { isNothing, readReviewFindings } from "@/utils/review-findings";

export interface PersonReason {
  text: string;
  itemsTitle: string;
  items: string[];
  moreCount: number;
  tab: string;
}

const MAX_ITEMS: number = 3;
const MAX_ITEM_LENGTH: number = 160;
const STOP_TAB: string = "activity";

interface ReasonParts {
  tab: string;
  text: string;
  itemsTitle: string;
  items: string[];
  hiddenCount?: number;
}

function makeShortReason({ tab, text, itemsTitle, items, hiddenCount = 0 }: ReasonParts): PersonReason {
  return {
    text,
    itemsTitle,
    items: items.slice(0, MAX_ITEMS).map(cutLongItem),
    moreCount: Math.max(0, items.length - MAX_ITEMS) + hiddenCount,
    tab,
  };
}

function cutLongItem(item: string): string {
  return item.length > MAX_ITEM_LENGTH ? `${item.slice(0, MAX_ITEM_LENGTH)}…` : item;
}

export function hasReason(reason: PersonReason): boolean {
  return reason.text !== "" || reason.items.length > 0;
}

export function makeUndoneReason(workReport: Comment): PersonReason {
  const undoneItems: string[] = getListItems(getSection(workReport.body, "못 한 것"));
  return makeShortReason({
    tab: "overview",
    text: "",
    itemsTitle: "일꾼이 하지 못했다고 적은 것",
    items: undoneItems.map((item: string): string => item.replaceAll("**", "")),
  });
}

export function makePersonReason(cause: PersonCause, stopComment: Comment, comments: readonly Comment[]): PersonReason {
  const text: string = readStopReason(stopComment.body);
  switch (cause) {
    case PersonCause.TEST_UNKNOWN:
      return makeUnknownTestReason(text, comments);
    case PersonCause.TEST_ROUNDS:
    case PersonCause.TEST_BY_PERSON:
      return makeFailedTestReason(text, comments);
    case PersonCause.REVIEW_ROUNDS:
      return makeReviewReason(FINDINGS_TITLE, "남은 고칠 점", text, comments);
    case PersonCause.REVIEW_UNKNOWN: {
      const title: string = "확인하지 못한 것";
      return makeReviewReason(title, title, text, comments);
    }
    case PersonCause.CI_ROUNDS:
      return makeCheckReason(text, stopComment);
    case PersonCause.FORBIDDEN_FILES:
      return makeFileReason(text, stopComment);
    default:
      return makeShortReason({ tab: STOP_TAB, text, itemsTitle: "", items: [] });
  }
}

function makeUnknownTestReason(stopText: string, comments: readonly Comment[]): PersonReason {
  const itemsTitle: string = "확인하지 못한 것";
  const report: Comment | undefined = comments.findLast(isTestComment);
  if (report === undefined) {
    return makeShortReason({ tab: STOP_TAB, text: stopText, itemsTitle, items: [] });
  }
  const text: string = stopText || readTestSummary(report.body);
  const items: string[] = readCriteriaWithMark(report.body, "➖").map(makeCriterionLine);
  return makeShortReason({ tab: "test", text, itemsTitle, items });
}

function makeFailedTestReason(stopText: string, comments: readonly Comment[]): PersonReason {
  const itemsTitle: string = "통과하지 못한 것";
  const report: Comment | undefined = comments.findLast(isTestComment);
  if (report === undefined) {
    return makeShortReason({ tab: STOP_TAB, text: stopText, itemsTitle, items: [] });
  }
  const text: string = stopText || readTestSummary(report.body);
  const criteria: FailedTest[] = readCriteriaWithMark(report.body, "❌");
  const failedTests: FailedTest[] = readFailedTests(report.body);
  if (failedTests.length > 0) {
    // ponytail: 보고에 완료 기준과 테스트를 잇는 정보가 없어 수를 견준 어림이다
    return makeShortReason({
      tab: "test",
      text,
      itemsTitle: "실패한 테스트",
      items: failedTests.map((test: FailedTest): string => test.name),
      hiddenCount: Math.max(0, criteria.length - failedTests.length),
    });
  }
  if (criteria.length > 0) {
    const items: string[] = criteria.map(makeCriterionLine);
    return makeShortReason({ tab: "test", text, itemsTitle, items });
  }
  const items: string[] = getListItems(getSection(report.body, "실패 원인"));
  return makeShortReason({ tab: "test", text, itemsTitle, items });
}

function readTestSummary(report: string): string {
  return readFirstSentence(getSection(report, "완료 기준별 결과"));
}

function makeCriterionLine(criterion: FailedTest): string {
  return criterion.why === "" ? criterion.name : `${criterion.name} — ${criterion.why}`;
}

const FINDINGS_TITLE: string = "지적";

function makeReviewReason(sectionTitle: string, itemsTitle: string, stopText: string, comments: readonly Comment[]): PersonReason {
  const report: Comment | undefined = comments.findLast(isReviewComment);
  if (report === undefined) {
    return makeShortReason({ tab: STOP_TAB, text: stopText, itemsTitle, items: [] });
  }
  const items: string[] = readReviewItems(report.body, sectionTitle);
  return makeShortReason({ tab: "review", text: stopText, itemsTitle, items });
}

function readReviewItems(report: string, sectionTitle: string): string[] {
  if (sectionTitle === FINDINGS_TITLE) {
    return readReviewFindings(report.split("\n")) ?? [];
  }
  return getListItems(getSection(report, sectionTitle));
}

function makeCheckReason(text: string, stopComment: Comment): PersonReason {
  // 엔진이 예전에 남긴 멈춤 코멘트에는 「왜」 줄이 없다
  const names: string[] = readCheckNames(text || getFirstLine(stopComment.body));
  const textWithoutNames: string = names.length > 0 ? "" : text;
  const itemsTitle: string = "통과하지 못한 검사";
  return makeShortReason({ tab: "pr", text: textWithoutNames, itemsTitle, items: names });
}

function makeFileReason(text: string, stopComment: Comment): PersonReason {
  const itemsTitle: string = "손대려던 파일";
  if (text === "") {
    const items: string[] = readOldFileNames(stopComment);
    return makeShortReason({ tab: STOP_TAB, text, itemsTitle, items });
  }
  const { sentence, files }: FileReason = splitFileNames(text);
  return makeShortReason({ tab: STOP_TAB, text: sentence, itemsTitle, items: files });
}

const WHY_LINE: RegExp = /^- \*\*왜\*\*: (.+)$/m; // 「- **왜**: 일꾼이 여러 번 고쳤지만 …」
const SENTENCE_POINTING_ABOVE: RegExp = /[^.]*바로 위[^.]*\.?/g; // 「남은 문제는 바로 위 결과에 있어요.」
const VERDICT_NOTE: RegExp = /\s*\(판정: [A-Z_]*\)/g; // 「(판정: BLOCKED)」

export function readStopReason(body: string): string {
  const match: RegExpExecArray | null = WHY_LINE.exec(body);
  if (match === null) {
    return "";
  }
  const whyText: string = match[1].replace(SENTENCE_POINTING_ABOVE, "");
  return whyText.replace(VERDICT_NOTE, "").trim();
}

const NAMES_IN_BRACKETS: RegExp = /\((.+)\)/; // 「통과하지 못한 검사가 남았어요(build, lint).」 → build, lint
const NAME_BORDER: RegExp = /, (?![^(]*\))/; // 「test (18, ubuntu-latest), lint」 → test (18, ubuntu-latest) 와 lint

function readCheckNames(whyText: string): string[] {
  const match: RegExpExecArray | null = NAMES_IN_BRACKETS.exec(whyText);
  return match === null ? [] : match[1].split(NAME_BORDER);
}

const FILES_AFTER_COLON: RegExp = /^(.+?): (.+)$/; // 「설정 파일을 고쳤어요: a.yml b.yml」
const TESTER_NOTE: RegExp = /\. 테스트는 테스터가 써요\.$/;

interface FileReason {
  sentence: string;
  files: string[];
}

function splitFileNames(whyText: string): FileReason {
  const match: RegExpExecArray | null = FILES_AFTER_COLON.exec(whyText.replace(TESTER_NOTE, ""));
  if (match === null) {
    return { sentence: whyText, files: [] };
  }
  const files: string[] = match[2].split(" ").filter((file: string): boolean => file !== "");
  return { sentence: `${match[1]}.`, files };
}

const TEXT_AFTER_COLON: RegExp = /: (.+)$/; // 「⚠️ … push 하지 않았어요: .github/claude.yml」 → .github/claude.yml

function readOldFileNames(stopComment: Comment): string[] {
  const match: RegExpExecArray | null = TEXT_AFTER_COLON.exec(getFirstLine(stopComment.body));
  return match === null ? [] : match[1].split(" ");
}

const SECTION_START: RegExp = /^## /m;

function getSection(body: string, title: string): string {
  const titleStart: number = body.indexOf(`## ${title}`);
  if (titleStart === -1) {
    return "";
  }
  const titleEnd: number = body.indexOf("\n", titleStart);
  if (titleEnd === -1) {
    return "";
  }
  const afterTitle: string = body.slice(titleEnd + 1);
  return afterTitle.split(SECTION_START)[0];
}

const LIST_ITEM: RegExp = /^(?:[-*]|\d+\.)\s+(.+)$/; // 「- 첫째」, 「* 첫째」, 「1. 첫째」

function getListItems(section: string): string[] {
  const items: string[] = [];
  for (const line of section.split("\n")) {
    const item: string | undefined = LIST_ITEM.exec(line)?.[1].trim();
    if (item !== undefined && !isNothing(item)) {
      items.push(item);
    }
  }
  return items;
}

function readFirstSentence(section: string): string {
  const lines: string[] = section.split("\n").map((line: string): string => line.trim());
  const firstLine: string | undefined = lines.find((line: string): boolean => line !== "" && !line.startsWith("|"));
  if (firstLine === undefined || isNothing(firstLine)) {
    return "";
  }
  return firstLine;
}
