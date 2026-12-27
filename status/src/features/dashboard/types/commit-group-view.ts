import type { CommitEntryView } from "@/features/dashboard/types/commit-entry-view";

export interface CommitGroupView {
  label: string;
  entries: CommitEntryView[];
}
