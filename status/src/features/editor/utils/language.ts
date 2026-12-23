/** 편집 칸이 색을 칠할 수 있는 언어입니다. */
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

/** 편집 칸 아래 상태 줄에 적는 언어 이름입니다. */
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

const LANGUAGE_OF_EXTENSION: Readonly<Record<string, CodeLanguage>> = {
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

/**
 * 파일 이름의 확장자로 언어를 고릅니다. 모르는 확장자와 확장자 없는 파일은 null 이고, 색칠 없이 보여 줘요.
 *
 * @param path - 저장소 안의 파일 경로. 예: "ui/src/App.jsx"
 */
export function languageOfPath(path: string): CodeLanguage | null {
  const name: string = path.slice(path.lastIndexOf("/") + 1);
  const dot: number = name.lastIndexOf(".");
  // Object.hasOwn 으로 본다. "x.constructor" 같은 이름이 객체의 기본 속성을 집지 않게
  const extension: string = name.slice(dot + 1).toLowerCase();
  return dot > 0 && Object.hasOwn(LANGUAGE_OF_EXTENSION, extension) ? LANGUAGE_OF_EXTENSION[extension] : null;
}
