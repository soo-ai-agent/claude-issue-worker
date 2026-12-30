// 사람 확인이 필요한 까닭(왜)을 멈춤 코멘트와 역할의 보고에서 뽑는다.
// 읽는 차례: 까닭의 모양 → 까닭 찾기 → 멈춤 코멘트 읽기 → 보고 읽기
import { PersonCause } from "@/features/dashboard/types";
import { readCriteriaWithMark, readFailedTests } from "@/features/tests/utils/test-report";
import type { Comment } from "@/types/github";
import { isReviewComment, isStopComment, isTestComment } from "@/utils/comment-kind";
import { isNothing, readReviewFindings } from "@/utils/review-findings";

// ── 까닭의 모양 ─────────────────────────────────────

export interface PersonReason {
  text: string | null;
  itemsTitle: string;
  items: string[];
  moreCount: number; // items 에 다 담지 못하고 남은 수
  tab: string; // 「전체 보기」가 열 이슈 화면의 탭
}

const MAX_ITEMS = 3;
const MAX_ITEM_LENGTH = 160;
// 멈춤 코멘트를 통째로 보여 주는 탭
const STOP_TAB = "activity";

interface ReasonParts {
  tab: string;
  text: string | null;
  itemsTitle: string;
  items: string[];
  hiddenCount?: number; // items 에 넣지 않았지만 더 있다고 알릴 수
}

// 보여 줄 글도 목록도 없으면 null 이다.
function makePersonReason(parts: ReasonParts): PersonReason | null {
  const { tab, text, itemsTitle, items, hiddenCount = 0 } = parts;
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

// ── 까닭 찾기 ───────────────────────────────────────

export function findPersonReason(
  cause: PersonCause,
  reasonComment: Comment | null,
  comments: Comment[],
): PersonReason | null {
  if (reasonComment === null) {
    return null;
  }

  // 바꾼 것 없이 끝났으면 멈춤 코멘트가 없다. 일꾼의 보고에서 못 한 것을 찾는다.
  // 그 보고는 개요 탭의 「일꾼의 마지막 보고」에 통째로 있다.
  if (cause === PersonCause.NO_CHANGE) {
    const undoneItems = getListItems(getSection(reasonComment.body, "못 한 것"));
    return makePersonReason({
      tab: "overview",
      text: null,
      itemsTitle: "일꾼이 하지 못했다고 적은 것",
      items: undoneItems.map((item) => item.replaceAll("**", "")),
    });
  }

  if (!isStopComment(reasonComment)) {
    return null;
  }
  const text = findStopReason(reasonComment.body);
  switch (cause) {
    case PersonCause.TEST_UNKNOWN:
      return findTestReason("➖", "확인하지 못한 것", text, comments);
    case PersonCause.TEST_ROUNDS:
    case PersonCause.TEST_BY_PERSON:
      return findTestReason("❌", "통과하지 못한 것", text, comments);
    case PersonCause.REVIEW_ROUNDS:
      return findReviewReason(FINDINGS_TITLE, "남은 고칠 점", text, comments);
    case PersonCause.REVIEW_UNKNOWN: {
      const title = "확인하지 못한 것";
      return findReviewReason(title, title, text, comments);
    }
    case PersonCause.CI_ROUNDS: {
      const names = text === null ? readOldCheckNames(reasonComment) : readCheckNames(text);
      // 「왜」 문장은 검사 이름 말고 담은 것이 없다. 이름을 뽑았으면 같은 이름이 두 번 나오지 않게 뺀다.
      const textWithoutNames = names.length > 0 ? null : text;
      const itemsTitle = "통과하지 못한 검사";
      return makePersonReason({ tab: "pr", text: textWithoutNames, itemsTitle, items: names });
    }
    case PersonCause.FORBIDDEN_FILES: {
      const itemsTitle = "손대려던 파일";
      if (text === null) {
        const items = readOldFileNames(reasonComment);
        return makePersonReason({ tab: STOP_TAB, text, itemsTitle, items });
      }
      const { sentence, files } = splitFileNames(text);
      return makePersonReason({ tab: STOP_TAB, text: sentence, itemsTitle, items: files });
    }
    default:
      return makePersonReason({ tab: STOP_TAB, text, itemsTitle: "", items: [] });
  }
}

// 마지막 테스트 보고의 표에서 mark(➖ 확인 못 함, ❌ 실패)가 붙은 완료 기준을 찾는다.
// 실패한 테스트의 이름이 보고에 적혀 있으면 완료 기준 대신 그 이름을 보여 준다.
function findTestReason(
  mark: string,
  itemsTitle: string,
  stopText: string | null,
  comments: Comment[],
): PersonReason | null {
  const report = comments.findLast(isTestComment);
  if (report === undefined) {
    return makePersonReason({ tab: STOP_TAB, text: stopText, itemsTitle, items: [] });
  }
  const resultSection = getSection(report.body, "완료 기준별 결과");
  const text = stopText ?? findFirstSentence(resultSection);
  const criteria = readCriteriaWithMark(report.body, mark);
  const failedTests = mark === "❌" ? readFailedTests(report.body) : [];
  if (failedTests.length > 0) {
    // 테스트 없이 실패한 완료 기준(문서처럼 테스트를 쓰지 않는 것)이 더 있으면 수로만 알린다.
    // 보고에 완료 기준과 테스트를 잇는 정보가 없어 수를 견준 어림이다. 테스트가 더 많으면 잡지 못한다.
    return makePersonReason({
      tab: "test",
      text,
      itemsTitle: "실패한 테스트",
      items: failedTests.map((test) => test.name),
      hiddenCount: Math.max(0, criteria.length - failedTests.length),
    });
  }
  let items = criteria.map(makeCriterionLine);
  if (mark === "❌" && items.length === 0) {
    items = getListItems(getSection(report.body, "실패 원인"));
  }
  return makePersonReason({ tab: "test", text, itemsTitle, items });
}

// ➖ 에서는 「어떻게 확인했나」가 왜 확인하지 못했는지를 알려 줘서 함께 보여 준다.
function makeCriterionLine(criterion: { name: string; why: string }): string {
  return criterion.why === "" ? criterion.name : `${criterion.name} — ${criterion.why}`;
}

const FINDINGS_TITLE = "지적";

// 마지막 리뷰의 「## sectionTitle」 절에 적힌 목록을 찾는다.
function findReviewReason(
  sectionTitle: string,
  itemsTitle: string,
  stopText: string | null,
  comments: Comment[],
): PersonReason | null {
  const report = comments.findLast(isReviewComment);
  if (report === undefined) {
    return makePersonReason({ tab: STOP_TAB, text: stopText, itemsTitle, items: [] });
  }
  let items = getListItems(getSection(report.body, sectionTitle));
  if (sectionTitle === FINDINGS_TITLE) {
    items = readReviewFindings(report.body.split("\n")) ?? [];
  }
  return makePersonReason({ tab: "review", text: stopText, itemsTitle, items });
}

// ── 멈춤 코멘트 읽기 ────────────────────────────────

const WHY_LINE = /^- \*\*왜\*\*: (.+)$/m; // 「- **왜**: 일꾼이 여러 번 고쳤지만 …」
const SENTENCE_POINTING_ABOVE = /[^.]*바로 위[^.]*\.?/g; // 「남은 문제는 바로 위 결과에 있어요.」
const VERDICT_NOTE = /\s*\(판정: [A-Z_]*\)/g; // 「(판정: BLOCKED)」

// 멈춤 코멘트의 「왜」 줄. 화면에서는 뜻이 없는 「바로 위」 문장과 판정 낱말은 뺀다.
export function findStopReason(body: string): string | null {
  const whyText = WHY_LINE.exec(body)?.[1];
  if (whyText === undefined) {
    return null;
  }
  const text = whyText.replace(SENTENCE_POINTING_ABOVE, "").replace(VERDICT_NOTE, "").trim();
  return text === "" ? null : text;
}

const NAMES_IN_BRACKETS = /\((.+)\)/; // 「통과하지 못한 검사가 남았어요(build, lint).」 → build, lint

function readCheckNames(whyText: string): string[] {
  const names = NAMES_IN_BRACKETS.exec(whyText)?.[1];
  return names === undefined ? [] : names.split(", ");
}

const FILES_AFTER_COLON = /^(.+?): (.+)$/; // 「설정 파일을 고쳤어요: a.yml b.yml」
const TESTER_NOTE = /\. 테스트는 테스터가 써요\.$/; // 일꾼이 테스트 파일을 고쳤을 때 파일 이름 뒤에 붙는 말

// 「왜」 문장을 콜론 앞의 문장과 콜론 뒤의 파일 이름으로 가른다. 괄호 안은 파일이 아니라 테스트 위치라 읽지 않는다.
function splitFileNames(whyText: string): { sentence: string; files: string[] } {
  const match = FILES_AFTER_COLON.exec(whyText.replace(TESTER_NOTE, ""));
  if (match === null) {
    return { sentence: whyText, files: [] };
  }
  const files = match[2].split(" ").filter((file) => file !== "");
  return { sentence: `${match[1]}.`, files };
}

// 예전 멈춤 코멘트에는 「왜」 줄이 없어서 첫 줄에서 이름을 읽는다.
// 예: 「⚠️ CI 가 실패했어요(build, lint). …」 → build, lint
function readOldCheckNames(stopComment: Comment): string[] {
  const match = /\(([^)]+)\)/.exec(stopComment.body.split("\n")[0]);
  return match === null ? [] : match[1].split(", ");
}

// 예: 「⚠️ 일꾼이 설정 파일을 고쳐 push 하지 않았어요: .github/claude.yml」 → .github/claude.yml
function readOldFileNames(stopComment: Comment): string[] {
  const match = /: (.+)$/.exec(stopComment.body.split("\n")[0]);
  return match === null ? [] : match[1].split(" ");
}

// ── 보고 읽기 ───────────────────────────────────────

// 「## 제목」 다음 줄부터 다음 「## 」 앞까지의 글
function getSection(body: string, title: string): string {
  const titleStart = body.indexOf(`## ${title}`);
  if (titleStart === -1) {
    return "";
  }
  const titleEnd = body.indexOf("\n", titleStart);
  if (titleEnd === -1) {
    return "";
  }
  const afterTitle = body.slice(titleEnd + 1);
  return afterTitle.split(/^## /m)[0];
}

const LIST_ITEM = /^(?:[-*]|\d+\.)\s+(.+)$/; // 「- 첫째」, 「* 첫째」, 「1. 첫째」

// 들여 쓴 줄은 앞 항목에 덧붙인 말이라 뺀다.
function getListItems(section: string): string[] {
  const items: string[] = [];
  for (const line of section.split("\n")) {
    const item = LIST_ITEM.exec(line)?.[1].trim();
    if (item !== undefined && !isNothing(item)) {
      items.push(item);
    }
  }
  return items;
}

// 표가 아닌 첫 글줄. 예: 「완료 기준 4개 중 3개 통과했어요.」
function findFirstSentence(section: string): string | null {
  const lines = section.split("\n").map((line) => line.trim());
  const firstLine = lines.find((line) => line !== "" && !line.startsWith("|"));
  if (firstLine === undefined || isNothing(firstLine)) {
    return null;
  }
  return firstLine;
}
