import type { Thread } from "@/types/thread";

export function lastTimeOf(thread: Thread): string {
  return thread.turns.length === 0 ? "" : thread.turns[thread.turns.length - 1].at;
}

export function sortThreads(threads: readonly Thread[]): Thread[] {
  return [...threads].sort((left: Thread, right: Thread): number => lastTimeOf(right).localeCompare(lastTimeOf(left)));
}
