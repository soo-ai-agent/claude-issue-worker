import fs from "node:fs";

interface TextPart {
  type: "text";
  text: string;
}

export interface ToolUsePart {
  type: "tool_use";
  name: string;
  input: Record<string, unknown>;
}

interface ThinkingPart {
  type: "thinking" | "redacted_thinking";
}

export type AssistantPart = TextPart | ToolUsePart | ThinkingPart;

interface ImagePart {
  type: "image";
}

interface ToolResultPart {
  type: "tool_result";
  content?: string | (TextPart | ImagePart)[];
  is_error?: boolean;
}

export type UserPart = TextPart | ImagePart | ToolResultPart;

interface FinishedResult {
  type: "result";
  subtype: "success";
  is_error: boolean;
  num_turns: number;
  result: string;
}

interface StoppedResult {
  type: "result";
  subtype:
    | "error_during_execution"
    | "error_max_turns"
    | "error_max_budget_usd"
    | "error_max_structured_output_retries"
    | "no_result";
  is_error: boolean;
  num_turns: number;
}

export type ResultEvent = FinishedResult | StoppedResult;

export interface RateLimitEvent {
  type: "rate_limit_event";
  rate_limit_info: { status: "allowed" | "allowed_warning" | "rejected"; resetsAt?: number };
}

export type ClaudeEvent =
  | { type: "assistant"; message: { content: AssistantPart[] } }
  | { type: "user"; message: { content: string | UserPart[] } }
  | ResultEvent
  | RateLimitEvent
  | { type: "system" }
  | { type: "unreadable" };

const LOG_FILE: string = "/tmp/claude-log.jsonl";

// Claude 가 결과를 내기 전에 죽으면 기록에 result 가 없다
const NO_RESULT: ResultEvent = { type: "result", subtype: "no_result", is_error: true, num_turns: 0 };

// Claude Code 는 JSON 이 아닌 오류 글도 찍고, 중간에 죽으면 마지막 줄을 쓰다 만다
export function readEvent(line: string): ClaudeEvent {
  try {
    return JSON.parse(line);
  } catch {
    return { type: "unreadable" };
  }
}

export function readEvents(): ClaudeEvent[] {
  return fs.readFileSync(LOG_FILE, "utf8").split("\n").map(readEvent);
}

export function findLastResult(events: ClaudeEvent[]): ResultEvent {
  const results: ResultEvent[] = events.filter((event: ClaudeEvent): event is ResultEvent => event.type === "result");
  return results.at(-1) ?? NO_RESULT;
}

export function getResultText(event: ResultEvent): string {
  return "result" in event ? event.result : "";
}

export function isFailedResult(event: ResultEvent): boolean {
  return event.is_error || !("result" in event);
}
