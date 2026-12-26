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

const LANGUAGE_BY_EXTENSION: Readonly<Record<string, CodeLanguage>> = {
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
  const name: string = path.slice(path.lastIndexOf("/") + 1);
  const dot: number = name.lastIndexOf(".");
  const extension: string = name.slice(dot + 1).toLowerCase();
  return dot > 0 && Object.hasOwn(LANGUAGE_BY_EXTENSION, extension) ? LANGUAGE_BY_EXTENSION[extension] : null;
}
