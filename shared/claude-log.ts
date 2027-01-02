import readline from "node:readline";
import { isFailedResult, readEvent } from "./claude-events.ts";
import type { AssistantPart, ClaudeEvent, ResultEvent, ToolUsePart, UserPart } from "./claude-events.ts";

const RUNNER_PATH: RegExp = /\/home\/runner\/work\/[^/\s"'`\\]+\/[^/\s"'`\\]+\//g; // /home/runner/work/shop/shop/
const INPUT_NAMES_TO_SHOW: string[] = ["file_path", "path", "command", "pattern", "description"];

function shorten(text: string, maxLength: number): string {
  const withoutRunnerPath: string = text.replace(RUNNER_PATH, "");
  const oneLine: string = withoutRunnerPath.replace(/\s+/g, " ").trim();
  if (oneLine.length > maxLength) {
    return oneLine.slice(0, maxLength) + "…";
  }
  return oneLine;
}

function isFilledText(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}

function getTarget(call: ToolUsePart): string {
  const values: unknown[] = INPUT_NAMES_TO_SHOW.map((name: string): unknown => call.input[name]);
  return values.find(isFilledText) ?? "";
}

function printToolCall(call: ToolUsePart): void {
  const target: string = getTarget(call);
  if (target === "") {
    console.log(`→ ${call.name}`);
  } else {
    console.log(`→ ${call.name}  ${shorten(target, 70)}`);
  }
}

function printClaudeMessage(parts: AssistantPart[]): void {
  for (const part of parts) {
    if (part.type === "tool_use") {
      printToolCall(part);
    } else if (part.type === "text" && part.text.trim() !== "") {
      console.log(`💬 ${shorten(part.text, 90)}`);
    }
  }
}

function printToolErrors(parts: UserPart[]): void {
  for (const part of parts) {
    if (part.type === "tool_result" && part.is_error) {
      const text: string = typeof part.content === "string" ? part.content : JSON.stringify(part.content ?? "");
      console.log(`⚠ 도구 오류  ${shorten(text, 70)}`);
    }
  }
}

function printResult(event: ResultEvent): void {
  if (!isFailedResult(event)) {
    console.log(`✅ 완료  (턴 ${event.num_turns})`);
    return;
  }
  const reason: string = "result" in event ? shorten(event.result, 90) : `(${event.subtype})`;
  console.log(`❌ 실패  ${reason}`);
}

function printLine(line: string): void {
  const event: ClaudeEvent = readEvent(line);
  if (event.type === "assistant") {
    printClaudeMessage(event.message.content);
  } else if (event.type === "user" && typeof event.message.content !== "string") {
    printToolErrors(event.message.content);
  } else if (event.type === "result") {
    printResult(event);
  }
}

readline.createInterface({ input: process.stdin }).on("line", printLine);
