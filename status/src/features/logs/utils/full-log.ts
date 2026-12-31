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

interface LogEvent {
  type: string;
  subtype?: string;
  is_error?: boolean;
  num_turns?: number;
  message?: { content?: LogPart[] | string };
}

interface LogPart {
  type: string;
  id?: string;
  tool_use_id?: string;
  text?: string;
  name?: string;
  input?: Record<string, unknown>;
  content?: unknown;
  is_error?: boolean;
}

interface ToolCall {
  name: string;
  entry: LogEntry;
}

export function readLogEntries(text: string): LogEntry[] {
  const entries: LogEntry[] = [];
  const toolCalls = new Map<string, ToolCall>();

  function addSaid(part: LogPart) {
    const said = part.text ?? "";
    if (said.trim() !== "") {
      entries.push(makeEntry(LogKind.SAY, said));
    }
  }

  function addToolCall(part: LogPart) {
    const entry = makeToolEntry(part);
    toolCalls.set(part.id ?? "", { name: part.name ?? "", entry });
    entries.push(entry);
  }

  function addToolResult(part: LogPart) {
    const call = toolCalls.get(part.tool_use_id ?? "");
    const entry = makeResultEntry(part, call?.name ?? "");
    if (entry !== null) {
      // 도구를 한꺼번에 부르면 결과가 뒤에 몰려 온다
      const index = call === undefined ? entries.length : entries.indexOf(call.entry) + 1;
      entries.splice(index, 0, entry);
    }
  }

  for (const event of readLogEvents(text)) {
    if (event.type === "result") {
      entries.push(makeEndEntry(event));
      continue;
    }
    for (const part of getMessageParts(event)) {
      if (event.type === "assistant" && part.type === "text") {
        addSaid(part);
      }
      if (event.type === "assistant" && part.type === "tool_use") {
        addToolCall(part);
      }
      if (event.type === "user" && part.type === "tool_result") {
        addToolResult(part);
      }
    }
  }
  return entries;
}

function getMessageParts(event: LogEvent): LogPart[] {
  const content = event.message?.content;
  return Array.isArray(content) ? content : [];
}

function readLogEvents(text: string): LogEvent[] {
  const events: LogEvent[] = [];
  for (const line of text.split("\n")) {
    try {
      events.push(JSON.parse(line));
    } catch {
      // 빈 줄이나 쓰다 만 줄은 건너뛴다
    }
  }
  return events;
}

function makeEntry(kind: LogKind, title: string): LogEntry {
  return { kind, title, body: "", isError: false, isDiff: false };
}

const TOOL_LABELS: Record<string, string> = { Edit: "Update", MultiEdit: "Update" };
const DIFF_TOOLS = ["Edit", "MultiEdit", "Write"];

function makeToolEntry(part: LogPart): LogEntry {
  const name = part.name ?? "";
  const input = part.input ?? {};
  const label = TOOL_LABELS[name] ?? name;
  const argument = getToolArgument(input);
  const title = argument === "" ? label : `${label}(${argument})`;
  if (!DIFF_TOOLS.includes(name)) {
    return makeEntry(LogKind.TOOL, title);
  }
  return { ...makeEntry(LogKind.TOOL, title), body: makeDiff(name, input), isDiff: true };
}

const ARGUMENT_NAMES = ["command", "file_path", "path", "pattern", "url", "description", "query"];

function getToolArgument(input: Record<string, unknown>): string {
  const name = ARGUMENT_NAMES.find((item) => typeof input[item] === "string");
  return name === undefined ? "" : String(input[name]);
}

function makeDiff(name: string, input: Record<string, unknown>): string {
  if (name === "Write") {
    return addToEachLine("+ ", input.content);
  }
  let edits = [input];
  if (name === "MultiEdit") {
    edits = (input.edits as Record<string, unknown>[] | undefined) ?? [];
  }
  const diffs = edits.map((edit) => {
    const removed = addToEachLine("- ", edit.old_string);
    const added = addToEachLine("+ ", edit.new_string);
    return `${removed}\n${added}`;
  });
  return diffs.join("\n");
}

function addToEachLine(start: string, text: unknown): string {
  const lines = String(text ?? "").split("\n");
  return lines.map((line) => start + line).join("\n");
}

function makeResultEntry(part: LogPart, toolName: string): LogEntry | null {
  const text = getContentText(part.content);
  const entry = makeEntry(LogKind.RESULT, "");
  if (part.is_error === true) {
    return { ...entry, body: text, isError: true };
  }
  if (DIFF_TOOLS.includes(toolName)) {
    return null;
  }
  if (toolName === "Read") {
    return { ...entry, body: `Read ${text.split("\n").length} lines` };
  }
  return { ...entry, body: text };
}

function getContentText(content: unknown): string {
  if (content === undefined) {
    return "";
  }
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content.map((item) => item.text ?? "").join("\n");
  }
  return JSON.stringify(content, null, 2);
}

function makeEndEntry(event: LogEvent): LogEntry {
  const hasBadEnding = event.subtype !== undefined && event.subtype !== "success";
  if (event.is_error === true || hasBadEnding) {
    const title = `실패 ${event.subtype ?? ""}`.trim();
    return { ...makeEntry(LogKind.END, title), isError: true };
  }
  const turnText = event.num_turns === undefined ? "" : ` (턴 ${event.num_turns})`;
  return makeEntry(LogKind.END, `완료${turnText}`);
}
