import type { UseQueryResult } from "@tanstack/react-query";

import { getRunUrl } from "@/config/dashboard";
import { useGetJobUrl } from "@/features/dashboard/hooks/use-get-job-url";
import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import { removeDraftFromReply, findDraftInReply, removeCurrentDraft } from "@/features/dashboard/utils/issue-draft";
import { TurnState } from "@/types/turn-state";

export interface TurnMessagesView {
  readonly prompt: string;
  readonly reply: string;
  readonly hasDraft: boolean;
  readonly isRunning: boolean;
  readonly lastActivity: string;
  readonly liveLogUrl: string;
}

export function useTurnMessages(row: DraftTurnRow): TurnMessagesView {
  const isRunning: boolean = row.turn.state === TurnState.RUNNING && !row.isStopped;
  const jobUrlQuery: UseQueryResult<string, Error> = useGetJobUrl(isRunning ? row.turn.run : null);
  return {
    prompt: removeCurrentDraft(row.turn.prompt),
    reply: removeDraftFromReply(row.turn.reply),
    hasDraft: findDraftInReply(row.turn.reply) !== null,
    isRunning: isRunning,
    lastActivity: row.turn.activity.trim().split("\n").at(-1) ?? "",
    liveLogUrl: jobUrlQuery.data ?? getRunUrl(row.turn.run),
  };
}
