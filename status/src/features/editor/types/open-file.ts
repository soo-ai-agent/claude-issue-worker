import type { UseQueryResult } from "@tanstack/react-query";

import type { CodeView } from "@/features/editor/types/code-view";
import type { Draft, FileSource } from "@/features/editor/utils/drafts";
import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

export type OpenFile =
  | { readonly kind: "none" }
  | { readonly kind: "missing"; readonly path: string }
  | {
    readonly kind: "file";
    readonly entry: TreeEntry;
    readonly canShow: boolean;
    readonly view: CodeView;
    readonly canUse: Readonly<Record<CodeView, boolean>>;
    readonly sourceQuery: UseQueryResult<FileSource, Error>;
    readonly change: ChangedFile | null;
    readonly draft: Draft | null;
    readonly readOnlyReason: string | null;
  };
