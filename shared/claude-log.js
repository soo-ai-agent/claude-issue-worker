const readline = require("readline");
const { hasFailedSubtype, isFailedResult } = require("./claude-limit");

const RUNNER_PATH = /\/home\/runner\/work\/[^/\s"'`\\]+\/[^/\s"'`\\]+\//g;
const INPUT_NAMES_TO_SHOW = ["file_path", "path", "command", "pattern", "description"];

function shorten(text, maxLength) {
  const oneLine = String(text).replace(RUNNER_PATH, "").replace(/\s+/g, " ").trim();
  if (oneLine.length > maxLength) {
    return oneLine.slice(0, maxLength) + "…";
  }
  return oneLine;
}

function getFirstInput(input) {
  if (!input) {
    return "";
  }
  const name = INPUT_NAMES_TO_SHOW.find((inputName) => input[inputName]);
  return name ? input[name] : "";
}

function hasText(part) {
  return part.type === "text" && (part.text || "").trim() !== "";
}

function getMessageParts(event) {
  return (event.message && event.message.content) || [];
}

function printToolCall(part) {
  const target = getFirstInput(part.input);
  if (target) {
    console.log(`→ ${part.name}  ${shorten(target, 70)}`);
  } else {
    console.log(`→ ${part.name}`);
  }
}

function printClaudeMessage(parts) {
  for (const part of parts) {
    if (part.type === "tool_use") {
      printToolCall(part);
    } else if (hasText(part)) {
      console.log(`💬 ${shorten(part.text, 90)}`);
    }
  }
}

function printToolErrors(parts) {
  for (const part of parts) {
    if (part.type === "tool_result" && part.is_error) {
      const content = typeof part.content === "string" ? part.content : JSON.stringify(part.content);
      console.log(`⚠ 도구 오류  ${shorten(content, 70)}`);
    }
  }
}

function printResult(event) {
  if (!isFailedResult(event)) {
    const turns = event.num_turns ? `  (턴 ${event.num_turns})` : "";
    console.log(`✅ 완료${turns}`);
    return;
  }
  const subtype = hasFailedSubtype(event) ? `  (${event.subtype})` : "";
  const reason = event.result ? `  ${shorten(event.result, 90)}` : "";
  console.log(`❌ 실패${subtype}${reason}`);
}

function printEvent(line) {
  try {
    const event = JSON.parse(line);
    const parts = getMessageParts(event);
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
