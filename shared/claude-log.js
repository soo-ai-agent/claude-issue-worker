const readline = require("readline");

// 러너의 저장소 경로(/home/runner/work/<저장소>/<저장소>/)는 자르기 전에 떼어 파일 이름이 남게 한다
const RUNNER_PATH = /\/home\/runner\/work\/[^/\s"'`\\]+\/[^/\s"'`\\]+\//g;

function shorten(text, maxLength) {
  const oneLine = String(text).replace(RUNNER_PATH, "").replace(/\s+/g, " ").trim();
  if (oneLine.length > maxLength) {
    return oneLine.slice(0, maxLength) + "…";
  }
  return oneLine;
}

const INPUT_NAMES_TO_SHOW = ["file_path", "path", "command", "pattern", "description"];

function firstFilledInput(input) {
  if (!input) {
    return "";
  }
  for (const name of INPUT_NAMES_TO_SHOW) {
    if (input[name]) {
      return input[name];
    }
  }
  return "";
}

function hasText(part) {
  if (part.type !== "text") {
    return false;
  }
  if (!part.text) {
    return false;
  }
  return part.text.trim() !== "";
}

function messageParts(event) {
  if (!event.message) {
    return [];
  }
  if (!event.message.content) {
    return [];
  }
  return event.message.content;
}

function printToolCall(part) {
  const target = firstFilledInput(part.input);
  if (target) {
    console.log("→ " + part.name + "  " + shorten(target, 70));
  } else {
    console.log("→ " + part.name);
  }
}

function printClaudeMessage(parts) {
  for (const part of parts) {
    if (part.type === "tool_use") {
      printToolCall(part);
    } else if (hasText(part)) {
      console.log("💬 " + shorten(part.text, 90));
    }
  }
}

function printToolErrors(parts) {
  for (const part of parts) {
    if (part.type !== "tool_result") {
      continue;
    }
    if (!part.is_error) {
      continue;
    }
    let content = part.content;
    if (typeof content !== "string") {
      content = JSON.stringify(content);
    }
    console.log("⚠ 도구 오류  " + shorten(content, 70));
  }
}

function printResult(event) {
  let hasFailedSubtype = false;
  if (event.subtype) {
    hasFailedSubtype = event.subtype !== "success";
  }
  let failed = false;
  if (event.is_error) {
    failed = true;
  }
  if (hasFailedSubtype) {
    failed = true;
  }

  if (!failed) {
    if (event.num_turns) {
      console.log("✅ 완료  (턴 " + event.num_turns + ")");
    } else {
      console.log("✅ 완료");
    }
    return;
  }
  let line = "❌ 실패";
  if (hasFailedSubtype) {
    line = line + "  (" + event.subtype + ")";
  }
  if (event.result) {
    line = line + "  " + shorten(event.result, 90);
  }
  console.log(line);
}

function printEvent(line) {
  try {
    const event = JSON.parse(line);
    const parts = messageParts(event);
    if (event.type === "assistant") {
      printClaudeMessage(parts);
    } else if (event.type === "user") {
      printToolErrors(parts);
    } else if (event.type === "result") {
      printResult(event);
    }
  } catch (error) {}
}

readline.createInterface({ input: process.stdin }).on("line", printEvent);
