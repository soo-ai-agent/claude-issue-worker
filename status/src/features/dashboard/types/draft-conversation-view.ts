import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import type { WorkflowRun } from "@/types/github/workflow-run";

/** 새 이슈 화면의 왼쪽(Claude 와 대화)이 그릴 값과 부를 함수입니다. */
export interface DraftConversationView {
  readonly turnRows: readonly DraftTurnRow[];
  // 보냈지만 아직 차례가 생기지 않은 말. 없으면 null
  readonly waitingPrompt: string | null;
  // 화면을 떠났다 온 사이 실행이 줄 서 있고, 아직 첫 차례를 남기지 않았다
  readonly isQueued: boolean;
  // 답을 남기지 못하고 끝난 실행
  readonly lostRuns: readonly WorkflowRun[];
  // 아직 아무 말도 없는 새 대화다
  readonly isEmpty: boolean;
  // Claude 가 답하는 중이거나 실행을 기다린다
  readonly isBusy: boolean;
  readonly message: string;
  readonly changeMessage: (message: string) => void;
  readonly canSend: boolean;
  readonly send: () => void;
  readonly sendError: Error | null;
  // 저장소의 워크플로가 예전 것이라 보내지 못했다
  readonly isOldWorkflow: boolean;
  readonly threadError: Error | null;
}
