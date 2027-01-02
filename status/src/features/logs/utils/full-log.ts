export enum LogKind {
  SAY = "say",
  TOOL = "tool",
  RESULT = "result",
  END = "end",
}

export interface LogEntry {
  kind: LogKind;
  title: string;
  body: string;
  isError: boolean;
  isDiff: boolean;
}

interface TextPart {
  type: "text";
  text: string;
}

interface ToolUsePart {
  type: "tool_use";
  id: string;
  name: string;
  input: ToolInput;
}

interface ToolResultPart {
  type: "tool_result";
  tool_use_id: string;
  content?: string | ResultBlock[];
  is_error?: boolean;
}

interface OtherPart {
  type: "thinking" | "redacted_thinking" | "image";
}

type ToolInput = Record<string, unknown>;

type ResultBlock = TextPart | OtherPart;

interface ResultEvent {
  type: "result";
  subtype: string;
  is_error: boolean;
  num_turns: number;
}

type AssistantPart = TextPart | ToolUsePart | OtherPart;

type UserPart = TextPart | ToolResultPart | OtherPart;

type LogEvent = { type: "assistant"; message: { content: AssistantPart[] } } | { type: "user"; message: { content: string | UserPart[] } } | { type: "system" | "rate_limit_event" } | ResultEvent;

interface ToolCall {
  name: string;
  entry: LogEntry;
}

export function readLogEntries(text: string): LogEntry[] {
  const entries: LogEntry[] = [];
  const toolCalls: Map<string, ToolCall> = new Map<string, ToolCall>();

  function addToolCall(part: ToolUsePart): void {
    const entry: LogEntry = makeToolEntry(part);
    toolCalls.set(part.id, { name: part.name, entry });
    entries.push(entry);
  }

  function addToolResult(part: ToolResultPart): void {
    const call: ToolCall | undefined = toolCalls.get(part.tool_use_id);
    // 큰 기록은 엔진이 앞부분을 잘라 올려서 도구를 부른 줄이 없을 수 있다
    if (call === undefined) {
      entries.push(makeResultEntry(part, ""));
      return;
    }
    if (DIFF_TOOLS.includes(call.name) && part.is_error !== true) {
      return;
    }
    const indexBelowCall: number = entries.indexOf(call.entry) + 1;
    entries.splice(indexBelowCall, 0, makeResultEntry(part, call.name));
  }

  function addAssistantPart(part: AssistantPart): void {
    if (part.type === "text" && part.text.trim() !== "") {
      entries.push(makeEntry(LogKind.SAY, part.text));
    }
    if (part.type === "tool_use") {
      addToolCall(part);
    }
  }

  function addUserPart(part: UserPart): void {
    if (part.type === "tool_result") {
      addToolResult(part);
    }
  }

  for (const event of readLogEvents(text)) {
    if (event.type === "assistant") {
      event.message.content.forEach(addAssistantPart);
    } else if (event.type === "user" && typeof event.message.content !== "string") {
      event.message.content.forEach(addUserPart);
    } else if (event.type === "result") {
      entries.push(makeEndEntry(event));
    }
  }
  return entries;
}

function readLogEvents(text: string): LogEvent[] {
  const events: LogEvent[] = [];
  for (const line of text.split("\n")) {
    try {
      events.push(JSON.parse(line));
    } catch {
      // Claude Code 는 JSON 이 아닌 오류 글도 찍고, 중간에 죽으면 마지막 줄을 쓰다 만다
    }
  }
  return events;
}

function makeEntry(kind: LogKind, title: string): LogEntry {
  return { kind, title, body: "", isError: false, isDiff: false };
}

const TOOL_LABELS: Record<string, string> = { Edit: "Update", MultiEdit: "Update" };
const DIFF_TOOLS: string[] = ["Edit", "MultiEdit", "Write"];

function makeToolEntry({ name, input }: ToolUsePart): LogEntry {
  const label: string = TOOL_LABELS[name] ?? name;
  const argument: string = getToolArgument(input);
  const title: string = argument === "" ? label : `${label}(${argument})`;
  if (!DIFF_TOOLS.includes(name)) {
    return makeEntry(LogKind.TOOL, title);
  }
  return { ...makeEntry(LogKind.TOOL, title), body: makeDiff(name, input), isDiff: true };
}

const ARGUMENT_NAMES: string[] = ["command", "file_path", "path", "pattern", "url", "description", "query"];

function getToolArgument(input: ToolInput): string {
  const texts: string[] = ARGUMENT_NAMES.map((name: string): string => readInputText(input, name));
  return texts.find((text: string): boolean => text !== "") ?? "";
}

// Claude 가 입력을 빠뜨리거나 다른 모양으로 넣은 도구 호출도 기록에 남는다
function readInputText(input: ToolInput, name: string): string {
  const value: unknown = input[name];
  return typeof value === "string" ? value : "";
}

function makeDiff(name: string, input: ToolInput): string {
  if (name === "Write") {
    return addToEachLine("+ ", readInputText(input, "content"));
  }
  const edits: ToolInput[] = Array.isArray(input.edits) ? input.edits : [input];
  const diffs: string[] = edits.map((edit: ToolInput): string => {
    const removed: string = addToEachLine("- ", readInputText(edit, "old_string"));
    const added: string = addToEachLine("+ ", readInputText(edit, "new_string"));
    return `${removed}\n${added}`;
  });
  return diffs.join("\n");
}

function addToEachLine(start: string, text: string): string {
  const lines: string[] = text.split("\n");
  return lines.map((line: string): string => start + line).join("\n");
}

function makeResultEntry(part: ToolResultPart, toolName: string): LogEntry {
  const text: string = getResultText(part);
  const entry: LogEntry = { ...makeEntry(LogKind.RESULT, ""), body: text };
  if (part.is_error === true) {
    return { ...entry, isError: true };
  }
  if (toolName === "Read") {
    return { ...entry, body: `Read ${text.split("\n").length} lines` };
  }
  return entry;
}

function getResultText({ content = "" }: ToolResultPart): string {
  if (typeof content === "string") {
    return content;
  }
  return content.map((block: ResultBlock): string => (block.type === "text" ? block.text : "")).join("\n");
}

function makeEndEntry(event: ResultEvent): LogEntry {
  if (event.is_error || event.subtype !== "success") {
    return { ...makeEntry(LogKind.END, `실패 ${event.subtype}`), isError: true };
  }
  return makeEntry(LogKind.END, `완료 (턴 ${event.num_turns})`);
}
