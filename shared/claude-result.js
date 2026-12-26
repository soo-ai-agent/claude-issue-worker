const fs = require("fs");

function readLogLines() {
  try {
    return fs.readFileSync("/tmp/claude-log.jsonl", "utf8").trim().split("\n");
  } catch (error) {
    return [];
  }
}

function parseLine(line) {
  try {
    return JSON.parse(line);
  } catch (error) {
    return null;
  }
}

function getLastResultText(lines) {
  for (const line of [...lines].reverse()) {
    const event = parseLine(line);
    if (event && event.type === "result") {
      return event.result || "";
    }
  }
  return "";
}

process.stdout.write(getLastResultText(readLogLines()) || "(결과 텍스트 없음 — 잡 로그의 스트림 참조)");
