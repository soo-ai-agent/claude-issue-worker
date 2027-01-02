import { expect, test } from "vitest";

import { getNoteName, parseNote, parseSkill, splitWikilinks } from "./note";
import { parseCallout } from "./note-html";
import { CalloutTone, LinkPartKind } from "@/features/brain/types";

const TEXT: string = [
  "---",
  "tags:",
  "  - codebase",
  "  - hub",
  "repo: storefront-web",
  'stack: [Next.js 15, "TypeScript"]',
  "---",
  "",
  "# Main",
  "",
  "| 날짜 | 기록 |",
  "| 1/5 | [[ADR-014 결제 상태머신\\|ADR-014]] |",
  "[[모듈/주문#흐름]] 과 [[주문]] 과 [[#이 노트 제목]]",
  "`[[코드 안]]`",
].join("\n");

test("앞머리 속성과 태그, 별칭·제목을 뗀 링크, 낱말 수를 읽는다", (): void => {
  expect(parseNote({ path: "brain/Main.md", text: TEXT })).toEqual({
    path: "brain/Main.md",
    name: "Main",
    folder: "",
    properties: {
      tags: ["codebase", "hub"],
      repo: "storefront-web",
      stack: ["Next.js 15", "TypeScript"],
    },
    linkedNames: ["ADR-014 결제 상태머신", "모듈/주문", "주문"],
    mentionedNames: [],
    wordCount: 23,
  });
});

test("스킬은 폴더 이름으로 부르고, 본문에서 굵게 쓰거나 - 가 든 코드로 쓴 스킬 이름만 읽는다", (): void => {
  const text: string = "---\nname: react\n---\n**form** 과 `ts-types` 를 본다. `react` 와 [[ -f a ]] 는 아니다.\n```\n**hooks**\n```";
  expect(parseSkill({ path: "skills/web/react/SKILL.md", text })).toMatchObject({
    name: "react",
    folder: "에이전트 스킬",
    linkedNames: [],
    mentionedNames: ["form", "ts-types"],
  });
  expect(getNoteName(".claude/skills/claude-issue/SKILL.md")).toBe("claude-issue");
});

test("글을 링크 조각으로 나누고 별칭을 보일 글로 쓴다", (): void => {
  expect(splitWikilinks("앞 [[결제|결제 흐름]] 뒤")).toEqual([
    { kind: LinkPartKind.TEXT, text: "앞 " },
    { kind: LinkPartKind.LINK, target: "결제", label: "결제 흐름" },
    { kind: LinkPartKind.TEXT, text: " 뒤" },
  ]);
});

test("끼워 넣은 그림은 노트 링크로 세지 않고, 끼워 넣은 노트와 점이 든 노트 이름은 센다", (): void => {
  const text: string = "![[그림.png]] ![[assets/흐름.svg|300]] ![[주문]] [[Next.js]] [[결제.md]]";
  expect(parseNote({ path: "brain/Main.md", text }).linkedNames).toEqual(["주문", "Next.js", "결제"]);
});

test("속성이 비었으면 본문의 가로줄까지를 속성으로 읽지 않는다", (): void => {
  const text: string = "---\n---\n할일: [[Main]]\n\n---\n끝";
  expect(parseNote({ path: "brain/기록.md", text })).toMatchObject({
    properties: {},
    linkedNames: ["Main"],
    wordCount: 4,
  });
});

test("인용 첫 줄의 [!종류] 제목을 콜아웃으로 읽고, 모르는 종류는 메모로 본다", (): void => {
  expect(parseCallout("[!note] 허브 노트\n작업 전에 본다.")).toEqual({
    callout: { label: "메모", tone: CalloutTone.INFO, title: "허브 노트" },
    rest: "작업 전에 본다.",
  });
  expect(parseCallout("[!WARNING]- 조심\n본문")?.callout.tone).toBe(CalloutTone.WARN);
  expect(parseCallout("[!custom]")?.callout.label).toBe("메모");
  expect(parseCallout("[!constructor]")?.callout.label).toBe("메모");
  expect(parseCallout("그냥 인용")).toBeNull();
});
