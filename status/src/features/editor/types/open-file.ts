import type { UseQueryResult } from "@tanstack/react-query";

import type { CodeView } from "@/features/editor/types/code-view";
import type { Draft, FileSource } from "@/features/editor/utils/drafts";
import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

export type OpenFile =
  | { kind: "none" }
  | { kind: "missing"; path: string }
  | {
      kind: "file";
      entry: TreeEntry;
      canShow: boolean;
      view: CodeView;
      canUse: Record<CodeView, boolean>;
      sourceQuery: UseQueryResult<FileSource, Error>;
      change: ChangedFile | null;
      draft: Draft | null;
      readOnlyReason: string | null;
    };
