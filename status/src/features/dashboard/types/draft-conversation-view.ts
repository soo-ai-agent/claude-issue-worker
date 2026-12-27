import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import type { WorkflowRun } from "@/types/github/workflow-run";

export interface DraftConversationView {
  turnRows: DraftTurnRow[];
  waitingPrompt: string | null;
  isQueued: boolean;
  runsWithoutReply: WorkflowRun[];
  isEmpty: boolean;
  isBusy: boolean;
  message: string;
  changeMessage: (message: string) => void;
  canSend: boolean;
  send: () => void;
  sendError: Error | null;
  isOldWorkflow: boolean;
  threadError: Error | null;
}
