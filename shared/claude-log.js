// 이 파일이 하는 일: Claude 의 출력(stream-json)을 받아, 한 일을 한 줄씩 짧게 찍는다
const readline = require("readline");
const { hasFailedSubtype, isFailedResult } = require("./claude-limit");

const RUNNER_PATH = /\/home\/runner\/work\/[^/\s"'`\\]+\/[^/\s"'`\\]+\//g; // /home/runner/work/shop/shop/
const INPUT_NAMES_TO_SHOW = ["file_path", "path", "command", "pattern", "description"];

function shorten(text, maxLength) {
  const withoutRunnerPath = String(text).replace(RUNNER_PATH, "");
  const oneLine = withoutRunnerPath.replace(/\s+/g, " ").trim();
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
      const isText = typeof part.content === "string";
      const content = isText ? part.content : JSON.stringify(part.content);
      console.log(`⚠ 도구 오류  ${shorten(content, 70)}`);
    }
  }
}

function printResult(event) {
  if (isFailedResult(event)) {
    const subtype = hasFailedSubtype(event) ? `  (${event.subtype})` : "";
    const reason = event.result ? `  ${shorten(event.result, 90)}` : "";
    console.log(`❌ 실패${subtype}${reason}`);
  } else {
    const turns = event.num_turns ? `  (턴 ${event.num_turns})` : "";
    console.log(`✅ 완료${turns}`);
  }
}

function printEvent(event) {
  const parts = getMessageParts(event);
  if (event.type === "assistant") {
    printClaudeMessage(parts);
  } else if (event.type === "user") {
    printToolErrors(parts);
  } else if (event.type === "result") {
    printResult(event);
  }
}

function printLine(line) {
  try {
    printEvent(JSON.parse(line));
  } catch (error) {
    // 읽지 못하는 줄 때문에 화면 출력이 멈추지 않게 건너뛴다
  }
}

readline.createInterface({ input: process.stdin }).on("line", printLine);
