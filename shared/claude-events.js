const fs = require("fs");

const LOG_FILE = "/tmp/claude-log.jsonl";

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

function findLastResult(events) {
  return events.filter((event) => event.type === "result").at(-1);
}

function hasFailedSubtype(event) {
  return Boolean(event.subtype) && event.subtype !== "success";
}

function isFailedResult(event) {
  return Boolean(event.is_error) || hasFailedSubtype(event);
}

module.exports = { readEvents, findLastResult, hasFailedSubtype, isFailedResult };
