import { StreamLanguage } from "@codemirror/language";
import type { Extension } from "@codemirror/state";

import { CodeLanguage } from "@/features/editor/utils/language";

export const LANGUAGE_LOADERS: Record<CodeLanguage, () => Promise<Extension>> = {
  [CodeLanguage.JAVASCRIPT]: async () =>
    (await import("@codemirror/lang-javascript")).javascript({ jsx: true }),
  [CodeLanguage.TYPESCRIPT]: async () =>
    (await import("@codemirror/lang-javascript")).javascript({ typescript: true }),
  [CodeLanguage.TSX]: async () =>
    (await import("@codemirror/lang-javascript")).javascript({ jsx: true, typescript: true }),
  [CodeLanguage.JSON]: async () => (await import("@codemirror/lang-json")).json(),
  [CodeLanguage.CSS]: async () => (await import("@codemirror/lang-css")).css(),
  [CodeLanguage.HTML]: async () => (await import("@codemirror/lang-html")).html(),
  [CodeLanguage.MARKDOWN]: async () => (await import("@codemirror/lang-markdown")).markdown(),
  [CodeLanguage.YAML]: async () => (await import("@codemirror/lang-yaml")).yaml(),
  [CodeLanguage.PYTHON]: async () => (await import("@codemirror/lang-python")).python(),
  [CodeLanguage.SHELL]: async () =>
    StreamLanguage.define((await import("@codemirror/legacy-modes/mode/shell")).shell),
};
