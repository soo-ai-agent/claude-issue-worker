import { describe, expect, it } from "vitest";

import { CodeLanguage, findLanguage } from "./language";

describe("findLanguage", (): void => {
  it("확장자로 언어를 고른다", (): void => {
    expect(findLanguage("src/cart.js")).toBe(CodeLanguage.JAVASCRIPT);
    expect(findLanguage("ui/src/App.jsx")).toBe(CodeLanguage.JAVASCRIPT);
    expect(findLanguage("src/app/routes/files.tsx")).toBe(CodeLanguage.TSX);
    expect(findLanguage("vite.config.ts")).toBe(CodeLanguage.TYPESCRIPT);
    expect(findLanguage("package.json")).toBe(CodeLanguage.JSON);
    expect(findLanguage(".github/workflows/work.yml")).toBe(CodeLanguage.YAML);
    expect(findLanguage("brain/note.md")).toBe(CodeLanguage.MARKDOWN);
    expect(findLanguage("scripts/run.sh")).toBe(CodeLanguage.SHELL);
  });

  it("확장자의 대소문자를 가리지 않는다", (): void => {
    expect(findLanguage("README.MD")).toBe(CodeLanguage.MARKDOWN);
  });

  it("모르는 확장자와 확장자 없는 파일은 일반 글이다", (): void => {
    expect(findLanguage("LICENSE")).toBe(CodeLanguage.PLAIN);
    expect(findLanguage("data.csv")).toBe(CodeLanguage.PLAIN);
    expect(findLanguage(".gitignore")).toBe(CodeLanguage.PLAIN);
    expect(findLanguage("dir.js/Makefile")).toBe(CodeLanguage.PLAIN);
    expect(findLanguage("x.constructor")).toBe(CodeLanguage.PLAIN);
  });
});
