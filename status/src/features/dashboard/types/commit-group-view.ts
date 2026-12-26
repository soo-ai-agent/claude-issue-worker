import type { CommitEntryView } from "@/features/dashboard/types/commit-entry-view";

/** 종류가 같은 커밋 묶음입니다. */
export interface CommitGroupView {
  readonly label: string;
  readonly entries: readonly CommitEntryView[];
}
