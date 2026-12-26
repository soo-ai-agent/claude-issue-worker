const fs = require("fs");

const LOG_FILE = "/tmp/claude-log.jsonl";
const LIMIT_TEXT = /usage limit|hit your .*limit|limit reached|rate_limit/i;
const EPOCH_IN_TEXT = /\|(\d{10})\b/;
const UNKNOWN_RESET_WAIT_SECONDS = 60 * 60;

function readEvents() {
  let lines = [];
  try {
    lines = fs.readFileSync(LOG_FILE, "utf8").split("\n");
  } catch (error) {
    return [];
  }
  const events = [];
  for (const line of lines) {
    try {
      events.push(JSON.parse(line));
    } catch (error) {}
  }
  return events;
}

function hasFailedSubtype(event) {
  return Boolean(event.subtype) && event.subtype !== "success";
}

function isFailedResult(event) {
  return Boolean(event.is_error) || hasFailedSubtype(event);
}

function findResetTime(events, now) {
  let rejectedReset = null;
  let result = null;
  for (const event of events) {
    const info = event.rate_limit_info;
    if (event.type === "rate_limit_event" && info && info.status === "rejected") {
      rejectedReset = Number(info.resetsAt) || now + UNKNOWN_RESET_WAIT_SECONDS;
    }
    if (event.type === "result") {
      result = event;
    }
  }
  if (rejectedReset !== null) {
    return rejectedReset;
  }
  if (!result || !isFailedResult(result)) {
    return null;
  }
  const text = String(result.result || "");
  if (!LIMIT_TEXT.test(text)) {
    return null;
  }
  const epoch = text.match(EPOCH_IN_TEXT);
  if (epoch) {
    return Number(epoch[1]);
  }
  return now + UNKNOWN_RESET_WAIT_SECONDS;
}

module.exports = { hasFailedSubtype, isFailedResult };

if (require.main === module) {
  const resetTime = findResetTime(readEvents(), Math.floor(Date.now() / 1000));
  if (resetTime !== null) {
    process.stdout.write(String(resetTime));
  }
}
