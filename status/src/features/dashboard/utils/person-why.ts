import type { FailedTest } from "@/features/tests/types/failed-test";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { getFirstLine } from "@/features/dashboard/utils/comment-title";
import { readCriteriaWithMark, readFailedTests } from "@/features/tests/utils/test-report";
import type { Comment } from "@/types/github/comment";
import { isReviewComment, isStopComment, isTestComment } from "@/utils/comment-kind";
import { isNothing, readReviewFindings } from "@/utils/review-findings";

export interface PersonReason {
  text: string | null;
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
  text: string | null;
  itemsTitle: string;
  items: string[];
  hiddenCount?: number;
}

function makePersonReason(parts: ReasonParts): PersonReason | null {
  const { tab, text, itemsTitle, items, hiddenCount = 0 }: ReasonParts = parts;
  if (text === null && items.length === 0) {
    return null;
  }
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

export function findPersonReason(cause: PersonCause, reasonComment: Comment | null, comments: readonly Comment[]): PersonReason | null {
  if (reasonComment === null) {
    return null;
  }

  // 바꾼 것 없이 끝나면 엔진이 멈춤 코멘트를 남기지 않아 일꾼의 보고에서 찾는다
  if (cause === PersonCause.NO_CHANGE) {
    const undoneItems: string[] = getListItems(getSection(reasonComment.body, "못 한 것"));
    return makePersonReason({
      tab: "overview",
      text: null,
      itemsTitle: "일꾼이 하지 못했다고 적은 것",
      items: undoneItems.map((item: string): string => item.replaceAll("**", "")),
    });
  }

  if (!isStopComment(reasonComment)) {
    return null;
  }
  const text: string | null = findStopReason(reasonComment.body);
  switch (cause) {
    case PersonCause.TEST_UNKNOWN:
      return findUnknownTestReason(text, comments);
    case PersonCause.TEST_ROUNDS:
    case PersonCause.TEST_BY_PERSON:
      return findFailedTestReason(text, comments);
    case PersonCause.REVIEW_ROUNDS:
      return findReviewReason(FINDINGS_TITLE, "남은 고칠 점", text, comments);
    case PersonCause.REVIEW_UNKNOWN: {
      const title: string = "확인하지 못한 것";
      return findReviewReason(title, title, text, comments);
    }
    case PersonCause.CI_ROUNDS:
      return findCheckReason(text, reasonComment);
    case PersonCause.FORBIDDEN_FILES:
      return findFileReason(text, reasonComment);
    default:
      return makePersonReason({ tab: STOP_TAB, text, itemsTitle: "", items: [] });
  }
}

function findUnknownTestReason(stopText: string | null, comments: readonly Comment[]): PersonReason | null {
  const itemsTitle: string = "확인하지 못한 것";
  const report: Comment | undefined = comments.findLast(isTestComment);
  if (report === undefined) {
    return makePersonReason({ tab: STOP_TAB, text: stopText, itemsTitle, items: [] });
  }
  const text: string | null = stopText ?? findTestSummary(report.body);
  const items: string[] = readCriteriaWithMark(report.body, "➖").map(makeCriterionLine);
  return makePersonReason({ tab: "test", text, itemsTitle, items });
}

function findFailedTestReason(stopText: string | null, comments: readonly Comment[]): PersonReason | null {
  const itemsTitle: string = "통과하지 못한 것";
  const report: Comment | undefined = comments.findLast(isTestComment);
  if (report === undefined) {
    return makePersonReason({ tab: STOP_TAB, text: stopText, itemsTitle, items: [] });
  }
  const text: string | null = stopText ?? findTestSummary(report.body);
  const criteria: FailedTest[] = readCriteriaWithMark(report.body, "❌");
  const failedTests: FailedTest[] = readFailedTests(report.body);
  if (failedTests.length > 0) {
    // 보고에 완료 기준과 테스트를 잇는 정보가 없어 수를 견준 어림이다
    return makePersonReason({
      tab: "test",
      text,
      itemsTitle: "실패한 테스트",
      items: failedTests.map((test: FailedTest): string => test.name),
      hiddenCount: Math.max(0, criteria.length - failedTests.length),
    });
  }
  if (criteria.length > 0) {
    const items: string[] = criteria.map(makeCriterionLine);
    return makePersonReason({ tab: "test", text, itemsTitle, items });
  }
  const items: string[] = getListItems(getSection(report.body, "실패 원인"));
  return makePersonReason({ tab: "test", text, itemsTitle, items });
}

function findTestSummary(report: string): string | null {
  return findFirstSentence(getSection(report, "완료 기준별 결과"));
}

function makeCriterionLine(criterion: { name: string; why: string }): string {
  return criterion.why === "" ? criterion.name : `${criterion.name} — ${criterion.why}`;
}

const FINDINGS_TITLE: string = "지적";

function findReviewReason(sectionTitle: string, itemsTitle: string, stopText: string | null, comments: readonly Comment[]): PersonReason | null {
  const report: Comment | undefined = comments.findLast(isReviewComment);
  if (report === undefined) {
    return makePersonReason({ tab: STOP_TAB, text: stopText, itemsTitle, items: [] });
  }
  let items: string[] = getListItems(getSection(report.body, sectionTitle));
  if (sectionTitle === FINDINGS_TITLE) {
    items = readReviewFindings(report.body.split("\n")) ?? [];
  }
  return makePersonReason({ tab: "review", text: stopText, itemsTitle, items });
}

function findCheckReason(text: string | null, stopComment: Comment): PersonReason | null {
  // 예전 멈춤 코멘트에는 「왜」 줄이 없어 첫 줄에서 읽는다
  const names: string[] = readCheckNames(text ?? getFirstLine(stopComment.body));
  // 「왜」 문장은 검사 이름 말고 담은 것이 없어, 같은 이름이 두 번 나오지 않게 뺀다
  const textWithoutNames: string | null = names.length > 0 ? null : text;
  const itemsTitle: string = "통과하지 못한 검사";
  return makePersonReason({ tab: "pr", text: textWithoutNames, itemsTitle, items: names });
}

function findFileReason(text: string | null, stopComment: Comment): PersonReason | null {
  const itemsTitle: string = "손대려던 파일";
  if (text === null) {
    const items: string[] = readOldFileNames(stopComment);
    return makePersonReason({ tab: STOP_TAB, text, itemsTitle, items });
  }
  const { sentence, files } = splitFileNames(text);
  return makePersonReason({ tab: STOP_TAB, text: sentence, itemsTitle, items: files });
}

const WHY_LINE: RegExp = /^- \*\*왜\*\*: (.+)$/m; // 「- **왜**: 일꾼이 여러 번 고쳤지만 …」
const SENTENCE_POINTING_ABOVE: RegExp = /[^.]*바로 위[^.]*\.?/g; // 「남은 문제는 바로 위 결과에 있어요.」
const VERDICT_NOTE: RegExp = /\s*\(판정: [A-Z_]*\)/g; // 「(판정: BLOCKED)」

export function findStopReason(body: string): string | null {
  const whyText: string | undefined = WHY_LINE.exec(body)?.[1];
  if (whyText === undefined) {
    return null;
  }
  const text: string = whyText.replace(SENTENCE_POINTING_ABOVE, "").replace(VERDICT_NOTE, "").trim();
  return text === "" ? null : text;
}

const NAMES_IN_BRACKETS: RegExp = /\((.+)\)/; // 「통과하지 못한 검사가 남았어요(build, lint).」 → build, lint
// 「test (18, ubuntu-latest), lint」 처럼 검사 이름의 괄호 안에도 쉼표가 있다
const NAME_BORDER: RegExp = /, (?![^(]*\))/;

function readCheckNames(whyText: string): string[] {
  const names: string | undefined = NAMES_IN_BRACKETS.exec(whyText)?.[1];
  return names === undefined ? [] : names.split(NAME_BORDER);
}

const FILES_AFTER_COLON: RegExp = /^(.+?): (.+)$/; // 「설정 파일을 고쳤어요: a.yml b.yml」
const TESTER_NOTE: RegExp = /\. 테스트는 테스터가 써요\.$/;

function splitFileNames(whyText: string): { sentence: string; files: string[] } {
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

// 들여 쓴 줄은 앞 항목에 덧붙인 말이라 뺀다.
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

function findFirstSentence(section: string): string | null {
  const lines: string[] = section.split("\n").map((line: string): string => line.trim());
  const firstLine: string | undefined = lines.find((line: string): boolean => line !== "" && !line.startsWith("|"));
  if (firstLine === undefined || isNothing(firstLine)) {
    return null;
  }
  return firstLine;
}
