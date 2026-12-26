import type { Thread } from "@/types/thread";

/** 대화의 마지막 차례 시각입니다. 차례가 없으면 빈 글자예요. */
export function lastTimeOf(thread: Thread): string {
  return thread.turns.length === 0 ? "" : thread.turns[thread.turns.length - 1].at;
}

/** 대화를 마지막 차례가 늦은 것부터 늘어놓습니다. 받은 목록은 고치지 않아요. */
export function sortThreads(threads: readonly Thread[]): Thread[] {
  return [...threads].sort((left: Thread, right: Thread): number => lastTimeOf(right).localeCompare(lastTimeOf(left)));
}
