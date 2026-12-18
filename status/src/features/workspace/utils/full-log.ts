export enum LogKind {
  SAY = "say",
  TOOL = "tool",
  RESULT = "result",
  END = "end",
}

/** CLI 화면의 한 덩어리입니다. Claude 의 말, 도구 호출, 도구 결과, 끝 줄 중 하나입니다. */
export interface LogEntry {
  readonly kind: LogKind;
  readonly title: string;
  readonly body: string;
  readonly isError: boolean;
}

interface LogPart {
  readonly type: string;
  readonly text?: string;
  readonly name?: string;
  readonly input?: Record<string, unknown>;
  readonly content?: unknown;
  readonly is_error?: boolean;
}

interface LogEvent {
  readonly type: string;
  readonly subtype?: string;
  readonly is_error?: boolean;
  readonly num_turns?: number;
  readonly message?: { readonly content?: readonly LogPart[] | string };
}

function textOf(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item: { text?: string }) => item.text ?? "").join("\n");
  }
  return value === undefined ? "" : JSON.stringify(value, null, 2);
}

function linesWith(prefix: string, text: unknown): string {
  return String(text ?? "").split("\n").map((line: string) => prefix + line).join("\n");
}

/** CLI 처럼 Bash 는 명령, Read 는 경로, Edit 는 바뀐 줄, Write 는 내용, 나머지는 입력 전체를 보여 줍니다. */
function inputText(name: string, input: Record<string, unknown>): string {
  if (name === "Bash") {
    return `$ ${input.command}`;
  }
  if (name === "Edit") {
    return `${input.file_path}\n${linesWith("- ", input.old_string)}\n${linesWith("+ ", input.new_string)}`;
  }
  if (name === "Read") {
    return String(input.file_path);
  }
  if (name === "Write") {
    return `${input.file_path}\n${input.content}`;
  }
  return JSON.stringify(input, null, 2);
}

function entriesOfPart(eventType: string, part: LogPart): LogEntry[] {
  if (eventType === "assistant" && part.type === "text" && (part.text ?? "").trim() !== "") {
    return [{ kind: LogKind.SAY, title: "Claude", body: part.text ?? "", isError: false }];
  }
  if (eventType === "assistant" && part.type === "tool_use") {
    const name: string = part.name ?? "";
    return [{ kind: LogKind.TOOL, title: name, body: inputText(name, part.input ?? {}), isError: false }];
  }
  if (eventType === "user" && part.type === "tool_result") {
    const isError: boolean = part.is_error === true;
    return [{ kind: LogKind.RESULT, title: isError ? "오류" : "결과", body: textOf(part.content), isError: isError }];
  }
  return [];
}

function endEntry(event: LogEvent): LogEntry {
  const failed: boolean = event.is_error === true || (event.subtype !== undefined && event.subtype !== "success");
  const turns: string = event.num_turns === undefined ? "" : ` (턴 ${event.num_turns})`;
  return {
    kind: LogKind.END,
    title: failed ? `실패 ${event.subtype ?? ""}`.trim() : `완료${turns}`,
    body: "",
    isError: failed,
  };
}

/** 엔진이 올린 stream-json 을 CLI 화면 순서대로 바꿉니다. 읽지 못하는 줄은 건너뜁니다. */
export function logEntries(text: string): LogEntry[] {
  return text.split("\n").flatMap((line: string): LogEntry[] => {
    let event: LogEvent;
    try {
      event = JSON.parse(line);
    } catch {
      return [];
    }
    if (event.type === "result") {
      return [endEntry(event)];
    }
    const content: readonly LogPart[] | string | undefined = event.message?.content;
    if (!Array.isArray(content)) {
      return [];
    }
    return content.flatMap((part: LogPart) => entriesOfPart(event.type, part));
  });
}
