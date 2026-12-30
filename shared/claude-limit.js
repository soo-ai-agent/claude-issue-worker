const fs = require("fs");

const LOG_FILE = "/tmp/claude-log.jsonl";
const LIMIT_TEXT = /usage limit|hit your .*limit|limit reached|rate_limit/i; // "Claude AI usage limit reached"
const EPOCH_IN_TEXT = /\|(\d{10})\b/; // "usage limit reached|1766102400" 의 1766102400
const UNKNOWN_RESET_WAIT_SECONDS = 60 * 60;

function readLines() {
  try {
    return fs.readFileSync(LOG_FILE, "utf8").split("\n");
  } catch (error) {
    return [];
  }
}

function readEvents() {
  const events = [];
  for (const line of readLines()) {
    try {
      events.push(JSON.parse(line));
    } catch (error) {
      // 빈 줄과 쓰다 만 줄은 건너뛴다
    }
  }
  return events;
}

function hasFailedSubtype(event) {
  return Boolean(event.subtype) && event.subtype !== "success";
}

function isFailedResult(event) {
  return Boolean(event.is_error) || hasFailedSubtype(event);
}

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

  const lastResult = events.filter((event) => event.type === "result").at(-1);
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

module.exports = { hasFailedSubtype, isFailedResult };

if (require.main === module) {
  const now = Math.floor(Date.now() / 1000);
  const resetTime = findResetTime(readEvents(), now);
  if (resetTime !== null) {
    process.stdout.write(String(resetTime));
  }
}
