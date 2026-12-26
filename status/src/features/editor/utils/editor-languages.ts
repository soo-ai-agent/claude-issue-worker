import { StreamLanguage } from "@codemirror/language";
import type { Extension } from "@codemirror/state";

import { CodeLanguage } from "@/features/editor/utils/language";

// 언어 묶음은 그 언어의 파일을 열 때만 받는다
export const LANGUAGE_LOADERS: Record<CodeLanguage, () => Promise<Extension>> = {
  [CodeLanguage.JAVASCRIPT]: async (): Promise<Extension> => (await import("@codemirror/lang-javascript")).javascript({ jsx: true }),
  [CodeLanguage.TYPESCRIPT]: async (): Promise<Extension> => (await import("@codemirror/lang-javascript")).javascript({ typescript: true }),
  [CodeLanguage.TSX]: async (): Promise<Extension> => (await import("@codemirror/lang-javascript")).javascript({ jsx: true, typescript: true }),
  [CodeLanguage.JSON]: async (): Promise<Extension> => (await import("@codemirror/lang-json")).json(),
  [CodeLanguage.CSS]: async (): Promise<Extension> => (await import("@codemirror/lang-css")).css(),
  [CodeLanguage.HTML]: async (): Promise<Extension> => (await import("@codemirror/lang-html")).html(),
  [CodeLanguage.MARKDOWN]: async (): Promise<Extension> => (await import("@codemirror/lang-markdown")).markdown(),
  [CodeLanguage.YAML]: async (): Promise<Extension> => (await import("@codemirror/lang-yaml")).yaml(),
  [CodeLanguage.PYTHON]: async (): Promise<Extension> => (await import("@codemirror/lang-python")).python(),
  [CodeLanguage.SHELL]: async (): Promise<Extension> => StreamLanguage.define((await import("@codemirror/legacy-modes/mode/shell")).shell),
};
