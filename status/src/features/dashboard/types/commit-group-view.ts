import type { CommitEntryView } from "@/features/dashboard/types/commit-entry-view";

export interface CommitGroupView {
  readonly label: string;
  readonly entries: readonly CommitEntryView[];
}
