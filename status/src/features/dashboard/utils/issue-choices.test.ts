import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

import { ISSUE_AREAS, ISSUE_KINDS } from "@/config/engine";
import { readIssueChoices, readSettingNames, writeIssueChoices } from "@/features/dashboard/utils/issue-choices";

const SHARED_FOLDER: string = `${import.meta.dirname}/../../../../../shared`;

test("기본 종류와 분야가 엔진의 목록과 같다", (): void => {
  expect(ISSUE_KINDS).toEqual(readSettingNames(readFileSync(`${SHARED_FOLDER}/issue-kinds.txt`, "utf8")));
  expect(ISSUE_AREAS).toEqual(readSettingNames(readFileSync(`${SHARED_FOLDER}/issue-areas.txt`, "utf8")));
});

test("Claude 의 초안, GitHub 양식, 목록으로 적은 글에서 고른 것을 읽는다", (): void => {
  const choices = { kind: "버그 수정", areas: ["프론트엔드", "백엔드"] };
  expect(readIssueChoices("## 종류\n\n버그 수정\n\n## 분야\n\n프론트엔드, 백엔드\n\n## 목표\n\n고친다")).toEqual(choices);
  expect(readIssueChoices("### 종류\r\n\r\n버그 수정\r\n\r\n### 분야\r\n\r\n- 프론트엔드\r\n- 백엔드")).toEqual(choices);
  expect(readIssueChoices("## 목표\n\n종류")).toEqual({ kind: "", areas: [] });
});

test("고르면 맨 위의 절만 바꾸고 나머지 글은 그대로 둔다", (): void => {
  const rest = "## 목표\n\n고친다\n\n## 완료 기준\n\n- [ ] 된다";
  const body: string = writeIssueChoices(rest, { kind: "버그 수정", areas: ["백엔드"] });
  expect(body).toBe(`## 종류\n\n버그 수정\n\n## 분야\n\n백엔드\n\n${rest}`);
  expect(writeIssueChoices(body, { kind: "기능 추가", areas: [] })).toBe(`## 종류\n\n기능 추가\n\n${rest}`);
  expect(writeIssueChoices(body, { kind: "", areas: [] })).toBe(rest);
});

test("제목 없이 쓴 글과 코드 속의 같은 제목은 고를 때마다 그대로 남는다", (): void => {
  for (const text of ["로그인이 안 돼요\n\n- 재현: 누른다", "```\n## 종류\n\n보기\n```"]) {
    const withKind: string = writeIssueChoices(text, { kind: "버그 수정", areas: [] });
    const withArea: string = writeIssueChoices(withKind, { kind: "버그 수정", areas: ["백엔드"] });
    expect(readIssueChoices(withArea)).toEqual({ kind: "버그 수정", areas: ["백엔드"] });
    expect(writeIssueChoices(withArea, { kind: "", areas: [] })).toBe(text);
  }
  expect(writeIssueChoices("## 종류\n\n버그 수정\n바로 아래 쓴 글", { kind: "", areas: [] })).toBe("바로 아래 쓴 글");
});

test("설정에 더한 줄에서 이름만 읽는다", (): void => {
  expect(readSettingNames("문서 정리: 코드는 고치지 않는다: 문서만\n\n- 데이터\n")).toEqual(["문서 정리", "데이터"]);
});
