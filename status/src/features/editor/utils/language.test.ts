import { describe, expect, it } from "vitest";

import { CodeLanguage, languageOfPath } from "./language";

describe("languageOfPath", () => {
  it("확장자로 언어를 고른다", () => {
    expect(languageOfPath("src/cart.js")).toBe(CodeLanguage.JAVASCRIPT);
    expect(languageOfPath("ui/src/App.jsx")).toBe(CodeLanguage.JAVASCRIPT);
    expect(languageOfPath("src/app/routes/files.tsx")).toBe(CodeLanguage.TSX);
    expect(languageOfPath("vite.config.ts")).toBe(CodeLanguage.TYPESCRIPT);
    expect(languageOfPath("package.json")).toBe(CodeLanguage.JSON);
    expect(languageOfPath(".github/workflows/work.yml")).toBe(CodeLanguage.YAML);
    expect(languageOfPath("brain/note.md")).toBe(CodeLanguage.MARKDOWN);
    expect(languageOfPath("scripts/run.sh")).toBe(CodeLanguage.SHELL);
  });

  it("확장자의 대소문자를 가리지 않는다", () => {
    expect(languageOfPath("README.MD")).toBe(CodeLanguage.MARKDOWN);
  });

  it("모르는 확장자와 확장자 없는 파일은 null 이다", () => {
    expect(languageOfPath("LICENSE")).toBeNull();
    expect(languageOfPath("data.csv")).toBeNull();
    expect(languageOfPath(".gitignore")).toBeNull();
    expect(languageOfPath("dir.js/Makefile")).toBeNull();
    expect(languageOfPath("x.constructor")).toBeNull();
  });
});
