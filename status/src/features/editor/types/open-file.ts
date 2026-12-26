import type { UseQueryResult } from "@tanstack/react-query";

import type { CodeView } from "@/features/editor/types/code-view";
import type { Draft, FileSource } from "@/features/editor/utils/drafts";
import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

/** 주소가 고른 파일입니다. 고르지 않았으면 none, 파일 목록에 없는 경로면 missing 이에요. */
export type OpenFile =
  | { readonly kind: "none" }
  | { readonly kind: "missing"; readonly path: string }
  | {
    readonly kind: "file";
    readonly entry: TreeEntry;
    // 글로 보여 줄 수 있는 파일인지(그림이나 너무 큰 파일이면 false)
    readonly canShow: boolean;
    // 지금 보는 방식. 주소가 쓸 수 없는 방식을 가리키면 「코드」다
    readonly view: CodeView;
    readonly canUse: Readonly<Record<CodeView, boolean>>;
    readonly sourceQuery: UseQueryResult<FileSource, Error>;
    // 이 이슈에서 바뀐 파일이면 그 변경
    readonly change: ChangedFile | null;
    // 아직 올리지 않은 내 수정. 없으면 null
    readonly draft: Draft | null;
    // 고칠 수 없는 까닭. 고칠 수 있으면 null
    readonly readOnlyReason: string | null;
  };
