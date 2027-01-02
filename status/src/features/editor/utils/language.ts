import { StreamLanguage } from "@codemirror/language";
import type { Extension } from "@codemirror/state";

export enum CodeLanguage {
  PLAIN = "plain",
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
  [CodeLanguage.PLAIN]: "일반 글",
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

const LANGUAGE_BY_EXTENSION: Map<string, CodeLanguage> = new Map([
  ["js", CodeLanguage.JAVASCRIPT],
  ["jsx", CodeLanguage.JAVASCRIPT],
  ["mjs", CodeLanguage.JAVASCRIPT],
  ["cjs", CodeLanguage.JAVASCRIPT],
  ["ts", CodeLanguage.TYPESCRIPT],
  ["mts", CodeLanguage.TYPESCRIPT],
  ["cts", CodeLanguage.TYPESCRIPT],
  ["tsx", CodeLanguage.TSX],
  ["json", CodeLanguage.JSON],
  ["css", CodeLanguage.CSS],
  ["html", CodeLanguage.HTML],
  ["htm", CodeLanguage.HTML],
  ["md", CodeLanguage.MARKDOWN],
  ["markdown", CodeLanguage.MARKDOWN],
  ["yml", CodeLanguage.YAML],
  ["yaml", CodeLanguage.YAML],
  ["py", CodeLanguage.PYTHON],
  ["sh", CodeLanguage.SHELL],
  ["bash", CodeLanguage.SHELL],
  ["zsh", CodeLanguage.SHELL],
]);

export function findLanguage(path: string): CodeLanguage {
  const name: string = path.slice(path.lastIndexOf("/") + 1);
  const dotIndex: number = name.lastIndexOf(".");
  if (dotIndex <= 0) {
    return CodeLanguage.PLAIN;
  }
  const extension: string = name.slice(dotIndex + 1).toLowerCase();
  return LANGUAGE_BY_EXTENSION.get(extension) ?? CodeLanguage.PLAIN;
}

export async function loadLanguage(language: CodeLanguage): Promise<Extension> {
  switch (language) {
    case CodeLanguage.PLAIN:
      return [];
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
