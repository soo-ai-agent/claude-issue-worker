// 파일 이름으로 언어를 알아내고, 그 언어의 글자를 색칠하는 도구를 내려받는다
import { StreamLanguage } from "@codemirror/language";
import type { Extension } from "@codemirror/state";

export enum CodeLanguage {
  JAVASCRIPT = "javascript",
  TYPESCRIPT = "typescript",
  TSX = "tsx",
  JSON = "json",
  CSS = "css",
  HTML = "html",
  MARKDOWN = "markdown",
  YAML = "yaml",
  PYTHON = "python",
  SHELL = "shell",
}

export const LANGUAGE_LABEL: Record<CodeLanguage, string> = {
  [CodeLanguage.JAVASCRIPT]: "JavaScript",
  [CodeLanguage.TYPESCRIPT]: "TypeScript",
  [CodeLanguage.TSX]: "TypeScript JSX",
  [CodeLanguage.JSON]: "JSON",
  [CodeLanguage.CSS]: "CSS",
  [CodeLanguage.HTML]: "HTML",
  [CodeLanguage.MARKDOWN]: "Markdown",
  [CodeLanguage.YAML]: "YAML",
  [CodeLanguage.PYTHON]: "Python",
  [CodeLanguage.SHELL]: "Shell",
};

const LANGUAGE_BY_EXTENSION: Record<string, CodeLanguage> = {
  js: CodeLanguage.JAVASCRIPT,
  jsx: CodeLanguage.JAVASCRIPT,
  mjs: CodeLanguage.JAVASCRIPT,
  cjs: CodeLanguage.JAVASCRIPT,
  ts: CodeLanguage.TYPESCRIPT,
  mts: CodeLanguage.TYPESCRIPT,
  cts: CodeLanguage.TYPESCRIPT,
  tsx: CodeLanguage.TSX,
  json: CodeLanguage.JSON,
  css: CodeLanguage.CSS,
  html: CodeLanguage.HTML,
  htm: CodeLanguage.HTML,
  md: CodeLanguage.MARKDOWN,
  markdown: CodeLanguage.MARKDOWN,
  yml: CodeLanguage.YAML,
  yaml: CodeLanguage.YAML,
  py: CodeLanguage.PYTHON,
  sh: CodeLanguage.SHELL,
  bash: CodeLanguage.SHELL,
  zsh: CodeLanguage.SHELL,
};

export function findLanguage(path: string): CodeLanguage | null {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dotIndex = name.lastIndexOf(".");
  // .gitignore 처럼 점으로 시작하는 이름은 확장자가 없는 것으로 본다
  if (dotIndex <= 0) {
    return null;
  }
  const extension = name.slice(dotIndex + 1).toLowerCase();
  // constructor 같은 이름을 객체에 본래 있는 것으로 잘못 찾지 않게 hasOwn 으로 본다
  return Object.hasOwn(LANGUAGE_BY_EXTENSION, extension) ? LANGUAGE_BY_EXTENSION[extension] : null;
}

// 쓰지 않는 언어까지 받지 않게 언어마다 따로 내려받는다
export async function loadLanguage(language: CodeLanguage): Promise<Extension> {
  switch (language) {
    case CodeLanguage.JAVASCRIPT:
      return (await import("@codemirror/lang-javascript")).javascript({ jsx: true });
    case CodeLanguage.TYPESCRIPT:
      return (await import("@codemirror/lang-javascript")).javascript({ typescript: true });
    case CodeLanguage.TSX:
      return (await import("@codemirror/lang-javascript")).javascript({
        jsx: true,
        typescript: true,
      });
    case CodeLanguage.JSON:
      return (await import("@codemirror/lang-json")).json();
    case CodeLanguage.CSS:
      return (await import("@codemirror/lang-css")).css();
    case CodeLanguage.HTML:
      return (await import("@codemirror/lang-html")).html();
    case CodeLanguage.MARKDOWN:
      return (await import("@codemirror/lang-markdown")).markdown();
    case CodeLanguage.YAML:
      return (await import("@codemirror/lang-yaml")).yaml();
    case CodeLanguage.PYTHON:
      return (await import("@codemirror/lang-python")).python();
    case CodeLanguage.SHELL:
      return StreamLanguage.define((await import("@codemirror/legacy-modes/mode/shell")).shell);
  }
}
