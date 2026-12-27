import { expect, test } from "vitest";

import { CalloutTone } from "@/features/brain/types/callout-tone";
import { LinkPartKind } from "@/features/brain/types/link-part-kind";

import { parseCallout, parseNote, splitWikilinks } from "./note";

const TEXT = [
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

test("앞머리 속성과 태그, 별칭·제목·폴더를 뗀 링크, 낱말 수를 읽는다", () => {
  expect(parseNote({ path: "brain/Main.md", text: TEXT })).toEqual({
    path: "brain/Main.md",
    name: "Main",
    folder: "",
    properties: {
      tags: ["codebase", "hub"],
      repo: "storefront-web",
      stack: ["Next.js 15", "TypeScript"],
    },
    tags: ["codebase", "hub"],
    linkedNames: ["ADR-014 결제 상태머신", "주문"],
    wordCount: 23,
  });
});

test("글을 링크 조각으로 나누고 별칭을 보일 글로 쓴다", () => {
  expect(splitWikilinks("앞 [[결제|결제 흐름]] 뒤")).toEqual([
    { kind: LinkPartKind.TEXT, text: "앞 " },
    { kind: LinkPartKind.LINK, target: "결제", label: "결제 흐름" },
    { kind: LinkPartKind.TEXT, text: " 뒤" },
  ]);
});

test("인용 첫 줄의 [!종류] 제목을 콜아웃으로 읽고, 모르는 종류는 메모로 본다", () => {
  expect(parseCallout("[!note] 허브 노트\n작업 전에 본다.")).toEqual({
    callout: { type: "note", label: "메모", tone: CalloutTone.INFO, title: "허브 노트" },
    rest: "작업 전에 본다.",
  });
  expect(parseCallout("[!WARNING]- 조심\n본문")?.callout.tone).toBe(CalloutTone.WARN);
  expect(parseCallout("[!custom]")?.callout.label).toBe("메모");
  expect(parseCallout("그냥 인용")).toBeNull();
});
