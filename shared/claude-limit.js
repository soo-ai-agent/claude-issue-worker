const { readEvents, findLastResult, isFailedResult } = require("./claude-events");

const LIMIT_TEXT = /usage limit|hit your .*limit|limit reached|rate_limit/i; // "Claude AI usage limit reached"
const EPOCH_IN_TEXT = /\|(\d{10})\b/; // "usage limit reached|1766102400" 의 1766102400
const UNKNOWN_RESET_WAIT_SECONDS = 60 * 60;

function isLimitRejection(event) {
  const info = event.rate_limit_info;
  return event.type === "rate_limit_event" && Boolean(info) && info.status === "rejected";
}

function findResetTime(events, now) {
  const unknownResetTime = now + UNKNOWN_RESET_WAIT_SECONDS;

  const lastRejection = events.filter(isLimitRejection).at(-1);
  if (lastRejection) {
    return Number(lastRejection.rate_limit_info.resetsAt) || unknownResetTime;
  }

  const lastResult = findLastResult(events);
  if (!lastResult || !isFailedResult(lastResult)) {
    return null;
  }
  const text = String(lastResult.result || "");
  if (!LIMIT_TEXT.test(text)) {
    return null;
  }
  const epoch = text.match(EPOCH_IN_TEXT);
  return epoch ? Number(epoch[1]) : unknownResetTime;
}

const now = Math.floor(Date.now() / 1000);
const resetTime = findResetTime(readEvents(), now);
if (resetTime !== null) {
  process.stdout.write(String(resetTime));
}
