/** 새 이슈의 종류. 종류마다 적을 절이 달라요. */
export enum IssueKind {
  FEATURE = "feature",
  BUG = "bug",
  REFACTOR = "refactor",
}

/** 이슈 본문의 절 하나. 제목이 그대로 "## 제목" 으로 들어가요. */
export interface PromptSection {
  readonly title: string;
  readonly hint: string;
  readonly required?: boolean;
}

export const ISSUE_KIND_LABELS: Record<IssueKind, string> = {
  [IssueKind.FEATURE]: "기능 추가",
  [IssueKind.BUG]: "버그 수정",
  [IssueKind.REFACTOR]: "구조 개선",
};

const GOAL: PromptSection = {
  title: "목표",
  hint: "무엇을, 왜 바꾸는지 한두 문장으로 적어요. 예: 장바구니 합계에 할인율을 적용해 결제 금액을 맞춘다.",
  required: true,
};
const SCOPE: PromptSection = {
  title: "고칠 범위",
  hint: "건드려도 되는 파일·함수·화면. 예: src/cart.js 의 getTotal, test/cart.test.js",
};
const REFERENCE: PromptSection = {
  title: "참고",
  hint: "관련 이슈·PR·문서 링크, 입력과 출력 예시, 화면 캡처 주소.",
};

export const ISSUE_SECTIONS: Record<IssueKind, readonly PromptSection[]> = {
  [IssueKind.FEATURE]: [
    GOAL,
    { title: "배경", hint: "지금은 어떻게 동작하고, 왜 이 기능이 필요한지." },
    SCOPE,
    { title: "건드리지 말 것", hint: "바꾸면 안 되는 파일·공개 API·동작. 예: getTotal 의 기존 반환값" },
    { title: "제약", hint: "지킬 규칙. 예: 외부 의존성 추가 금지, Node 내장 모듈만 사용, 금액은 원 단위 정수" },
    REFERENCE,
  ],
  [IssueKind.BUG]: [
    GOAL,
    { title: "재현 방법", hint: "1. 이렇게 하면\n2. 이렇게 하고\n3. 이렇게 된다", required: true },
    { title: "기대 동작", hint: "원래 어떻게 되어야 하는지.", required: true },
    { title: "실제 동작", hint: "지금 실제로 어떻게 되는지. 오류 메시지가 있으면 그대로 붙여요.", required: true },
    SCOPE,
    REFERENCE,
  ],
  [IssueKind.REFACTOR]: [
    GOAL,
    { title: "배경", hint: "지금 구조의 어떤 점이 문제인지." },
    SCOPE,
    { title: "바뀌면 안 되는 동작", hint: "리팩터링 뒤에도 같아야 하는 동작과 공개 API.", required: true },
    REFERENCE,
  ],
};

export const CHECKLIST_HINTS: Record<IssueKind, string> = {
  [IssueKind.FEATURE]: "applyDiscount(2500, 10) 은 2250 을 돌려준다\n할인율이 0~100 밖이면 RangeError 를 던진다\nnpm test 가 통과한다",
  [IssueKind.BUG]: "재현 방법대로 해도 기대 동작대로 된다\n이 버그를 다시 잡는 테스트가 있다\nnpm test 가 통과한다",
  [IssueKind.REFACTOR]: "바뀌면 안 되는 동작이 그대로다 (기존 테스트 통과)\n고친 함수마다 테스트가 있다\nnpm test 가 통과한다",
};

/**
 * 절과 완료 기준을 Claude 가 읽을 프롬프트 형식의 이슈 본문으로 묶어요.
 *
 * @param sections - 절 제목과 적은 글. 빈 절은 뺍니다.
 * @param checklistText - 한 줄에 하나씩 적은 완료 기준.
 * @returns "## 제목" 절들과 "## 완료 기준" 목록. 완료 기준이 한 줄도 없으면 빈 문자열.
 */
export function issuePrompt(sections: readonly { title: string; text: string }[], checklistText: string): string {
  const items: string[] = checklistText.split("\n").map((line: string) => line.trim().replace(/^[-*]\s*(\[.\]\s*)?/, "")).filter((line: string) => line !== "");
  if (items.length === 0) {
    return "";
  }
  const parts: string[] = sections
    .filter((section) => section.text.trim() !== "")
    .map((section) => `## ${section.title}\n\n${section.text.trim()}`);
  parts.push(`## 완료 기준\n\n${items.map((item: string) => `- ${item}`).join("\n")}`);
  return `${parts.join("\n\n")}\n`;
}

/** 채우지 않은 필수 절의 제목을 돌려줘요. */
export function missingSections(kind: IssueKind, texts: Readonly<Record<string, string>>): string[] {
  return ISSUE_SECTIONS[kind]
    .filter((section: PromptSection) => section.required === true && (texts[section.title] ?? "").trim() === "")
    .map((section: PromptSection) => section.title);
}
