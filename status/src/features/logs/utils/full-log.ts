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
  const toolCalls: Map<string, ToolCall> = new Map<string, ToolCall>();

  function addSaid(part: LogPart): void {
    const said: string = part.text ?? "";
    if (said.trim() !== "") {
      entries.push(makeEntry(LogKind.SAY, said));
    }
  }

  function addToolCall(part: LogPart): void {
    const entry: LogEntry = makeToolEntry(part);
    toolCalls.set(part.id ?? "", { name: part.name ?? "", entry });
    entries.push(entry);
  }

  function addToolResult(part: LogPart): void {
    const call: ToolCall | undefined = toolCalls.get(part.tool_use_id ?? "");
    const entry: LogEntry | null = makeResultEntry(part, call?.name ?? "");
    if (entry !== null) {
      // 도구를 한꺼번에 부르면 결과가 뒤에 몰려 온다
      const index: number = call === undefined ? entries.length : entries.indexOf(call.entry) + 1;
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
  const content: string | LogPart[] | undefined = event.message?.content;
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
const DIFF_TOOLS: string[] = ["Edit", "MultiEdit", "Write"];

function makeToolEntry(part: LogPart): LogEntry {
  const name: string = part.name ?? "";
  const input: Record<string, unknown> = part.input ?? {};
  const label: string = TOOL_LABELS[name] ?? name;
  const argument: string = getToolArgument(input);
  const title: string = argument === "" ? label : `${label}(${argument})`;
  if (!DIFF_TOOLS.includes(name)) {
    return makeEntry(LogKind.TOOL, title);
  }
  return { ...makeEntry(LogKind.TOOL, title), body: makeDiff(name, input), isDiff: true };
}

const ARGUMENT_NAMES: string[] = ["command", "file_path", "path", "pattern", "url", "description", "query"];

function getToolArgument(input: Record<string, unknown>): string {
  const name: string | undefined = ARGUMENT_NAMES.find((item: string): boolean => typeof input[item] === "string");
  return name === undefined ? "" : String(input[name]);
}

function makeDiff(name: string, input: Record<string, unknown>): string {
  if (name === "Write") {
    return addToEachLine("+ ", input.content);
  }
  let edits: Record<string, unknown>[] = [input];
  if (name === "MultiEdit") {
    edits = (input.edits as Record<string, unknown>[] | undefined) ?? [];
  }
  const diffs: string[] = edits.map((edit: Record<string, unknown>): string => {
    const removed: string = addToEachLine("- ", edit.old_string);
    const added: string = addToEachLine("+ ", edit.new_string);
    return `${removed}\n${added}`;
  });
  return diffs.join("\n");
}

function addToEachLine(start: string, text: unknown): string {
  const lines: string[] = String(text ?? "").split("\n");
  return lines.map((line: string): string => start + line).join("\n");
}

function makeResultEntry(part: LogPart, toolName: string): LogEntry | null {
  const text: string = getContentText(part.content);
  const entry: LogEntry = makeEntry(LogKind.RESULT, "");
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
  const hasBadEnding: boolean = event.subtype !== undefined && event.subtype !== "success";
  if (event.is_error === true || hasBadEnding) {
    const title: string = `실패 ${event.subtype ?? ""}`.trim();
    return { ...makeEntry(LogKind.END, title), isError: true };
  }
  const turnText: string = event.num_turns === undefined ? "" : ` (턴 ${event.num_turns})`;
  return makeEntry(LogKind.END, `완료${turnText}`);
}
