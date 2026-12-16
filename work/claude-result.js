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

function lastResultText(lines) {
  for (let lineNumber = lines.length - 1; lineNumber >= 0; lineNumber--) {
    const event = parseLine(lines[lineNumber]);
    if (!event) {
      continue;
    }
    if (event.type !== "result") {
      continue;
    }
    if (event.result) {
      return event.result;
    }
    return "";
  }
  return "";
}

const resultText = lastResultText(readLogLines());
if (resultText) {
  process.stdout.write(resultText);
} else {
  process.stdout.write("(결과 텍스트 없음 — 잡 로그의 스트림 참조)");
}
