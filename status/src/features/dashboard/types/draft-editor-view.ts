import type { BodyMode } from "@/features/dashboard/types/body-mode";
import type { Issue } from "@/types/github/issue";

export interface DraftEditorView {
  title: string;
  changeTitle: (title: string) => void;
  body: string;
  changeBody: (body: string) => void;
  bodyMode: BodyMode;
  changeBodyMode: (mode: BodyMode) => void;
  isReady: boolean;
  checklistCount: number;
  receivedAt: string | null;
  isBusy: boolean;
  isCreatingIssue: boolean;
  createdIssue: Issue | null;
  createError: Error | null;
  createIssue: () => void;
}
