import type { UseQueryResult } from "@tanstack/react-query";

import { runUrl } from "@/config/dashboard";
import { useGetJobUrl } from "@/features/dashboard/hooks/use-get-job-url";
import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import { chatTextOfReply, draftOfReply, spokenPart } from "@/features/dashboard/utils/issue-draft";
import { TurnState } from "@/types/turn-state";

export interface TurnMessagesView {
  // 사람이 쓴 말. 함께 보낸 초안은 뺀다
  readonly prompt: string;
  // Claude 의 답. 초안은 오른쪽에 따로 보이므로 뺀다
  readonly reply: string;
  readonly hasDraft: boolean;
  readonly isRunning: boolean;
  // 도는 중이면 마지막 활동 한 줄로 무엇을 읽는지 보인다. 없으면 빈 글자
  readonly lastActivity: string;
  // 도는 실행의 실시간 로그 주소
  readonly liveLogUrl: string;
}

/** 초안 대화의 차례 하나가 그릴 값입니다. 도는 차례만 실시간 로그 주소를 읽어요. */
export function useTurnMessages(row: DraftTurnRow): TurnMessagesView {
  const isRunning: boolean = row.turn.state === TurnState.RUNNING && !row.isStopped;
  const jobUrlQuery: UseQueryResult<string, Error> = useGetJobUrl(isRunning ? row.turn.run : null);
  return {
    prompt: spokenPart(row.turn.prompt),
    reply: chatTextOfReply(row.turn.reply),
    hasDraft: draftOfReply(row.turn.reply) !== null,
    isRunning: isRunning,
    lastActivity: row.turn.activity.trim().split("\n").at(-1) ?? "",
    // 잡이 생기기 전이거나 못 읽으면 실행 화면 주소다
    liveLogUrl: jobUrlQuery.data ?? runUrl(row.turn.run),
  };
}
