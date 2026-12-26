import type { BodyMode } from "@/features/dashboard/types/body-mode";
import type { Issue } from "@/types/github/issue";

export interface DraftEditorView {
  readonly title: string;
  readonly changeTitle: (title: string) => void;
  readonly body: string;
  readonly changeBody: (body: string) => void;
  readonly bodyMode: BodyMode;
  readonly changeBodyMode: (mode: BodyMode) => void;
  readonly isReady: boolean;
  readonly checklistCount: number;
  readonly receivedAt: string | null;
  readonly isBusy: boolean;
  readonly isFiling: boolean;
  readonly filedIssue: Issue | null;
  readonly fileError: Error | null;
  readonly file: () => void;
}
