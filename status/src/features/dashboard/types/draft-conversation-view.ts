import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import type { WorkflowRun } from "@/types/github/workflow-run";

export interface DraftConversationView {
  readonly turnRows: readonly DraftTurnRow[];
  readonly waitingPrompt: string | null;
  readonly isQueued: boolean;
  readonly runsWithoutReply: readonly WorkflowRun[];
  readonly isEmpty: boolean;
  readonly isBusy: boolean;
  readonly message: string;
  readonly changeMessage: (message: string) => void;
  readonly canSend: boolean;
  readonly send: () => void;
  readonly sendError: Error | null;
  readonly isOldWorkflow: boolean;
  readonly threadError: Error | null;
}
