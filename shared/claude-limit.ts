import { findLastResult, getResultText, isFailedResult, readEvents } from "./claude-events.ts";
import type { ClaudeEvent, RateLimitEvent, ResultEvent } from "./claude-events.ts";

const LIMIT_TEXT: RegExp = /usage limit|hit your .*limit|limit reached|rate_limit/i; // "Claude AI usage limit reached"
const EPOCH_IN_TEXT: RegExp = /\|(\d{10})\b/; // "usage limit reached|1766102400" 의 1766102400
const UNKNOWN_RESET_WAIT_SECONDS: number = 60 * 60;
const NOT_LIMITED: number = 0;

function isLimitRejection(event: ClaudeEvent): event is RateLimitEvent {
  return event.type === "rate_limit_event" && event.rate_limit_info.status === "rejected";
}

function findResetTime(events: ClaudeEvent[], now: number): number {
  const unknownResetTime: number = now + UNKNOWN_RESET_WAIT_SECONDS;

  const lastRejection: RateLimitEvent | undefined = events.filter(isLimitRejection).at(-1);
  if (lastRejection !== undefined) {
    return lastRejection.rate_limit_info.resetsAt ?? unknownResetTime;
  }

  const lastResult: ResultEvent = findLastResult(events);
  const text: string = getResultText(lastResult);
  if (!isFailedResult(lastResult) || !LIMIT_TEXT.test(text)) {
    return NOT_LIMITED;
  }
  const epoch: RegExpExecArray | null = EPOCH_IN_TEXT.exec(text);
  return epoch === null ? unknownResetTime : Number(epoch[1]);
}

const now: number = Math.floor(Date.now() / 1000);
const resetTime: number = findResetTime(readEvents(), now);
if (resetTime !== NOT_LIMITED) {
  process.stdout.write(String(resetTime));
}
