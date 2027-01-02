import fs from "node:fs";

interface FileResponse {
  sha: string;
  content: string;
}

interface Turn {
  run: number;
  at: string;
  prompt: string;
  state: string;
  reply: string;
  activity: string;
}

interface Thread {
  workspace: string;
  title: string;
  turns: Turn[];
}

interface SaveRequest {
  message: string;
  content: string;
  branch: string;
  sha?: string;
}

const LOG_BRANCH: string = "claude-workspace";
const HISTORY_TURNS: number = 10;
const TITLE_MAX_LENGTH: number = 60;
const REPLY_MAX_LENGTH: number = 4000;
// 예: <!-- claude-options model=opus effort=high -->
const OPTIONS_AT_END: RegExp = /\s*<!-- claude-options .* -->$/;

const NO_FILE: FileResponse = { sha: "", content: "" };

function readEnv(name: string): string {
  const value: string | undefined = process.env[name];
  if (value === undefined) {
    throw new Error(`환경변수가 없어요: ${name}`);
  }
  return value;
}

// 첫 차례라 대화 파일이 아직 없으면 thread.sh 의 download_or_empty 가 빈 파일을 남긴다
function readResponse(path: string): FileResponse {
  const text: string = fs.readFileSync(path, "utf8");
  return text === "" ? NO_FILE : JSON.parse(text);
}

function makeThread(): Thread {
  const firstLine: string = readEnv("CLAUDE_PROMPT").split("\n")[0];
  return {
    workspace: readEnv("CLAUDE_WORKSPACE"),
    title: firstLine.slice(0, TITLE_MAX_LENGTH),
    turns: [],
  };
}

function readThread(response: FileResponse): Thread {
  if (response.content === "") {
    return makeThread();
  }
  return JSON.parse(Buffer.from(response.content, "base64").toString("utf8"));
}

function printHistory(path: string): void {
  const thread: Thread = readThread(readResponse(path));
  const finishedTurns: Turn[] = thread.turns.filter((turn: Turn): boolean => turn.state !== "running");
  const lastTurns: Turn[] = finishedTurns.slice(-HISTORY_TURNS);
  if (lastTurns.length === 0) {
    return;
  }
  process.stdout.write("## 앞선 대화\n\n");
  for (const turn of lastTurns) {
    const reply: string = turn.reply.slice(0, REPLY_MAX_LENGTH);
    const prompt: string = turn.prompt.replace(OPTIONS_AT_END, "");
    process.stdout.write(`사람: ${prompt}\n\n너: ${reply}\n\n`);
  }
}

// GitHub 는 1MB 를 넘는 파일의 content 를 비워 보낸다
function printLargeFileSha(path: string): void {
  const { sha, content }: FileResponse = readResponse(path);
  if (content === "") {
    process.stdout.write(sha);
  }
}

function saveTurn(thread: Thread, turn: Turn): void {
  const index: number = thread.turns.findIndex((savedTurn: Turn): boolean => savedTurn.run === turn.run);
  if (index === -1) {
    thread.turns.push(turn);
    return;
  }
  const startedAt: string = thread.turns[index].at;
  thread.turns[index] = { ...turn, at: startedAt };
}

function printSaveRequest(path: string, state: string, reply: string, activity: string): void {
  const response: FileResponse = readResponse(path);
  const thread: Thread = readThread(response);
  saveTurn(thread, {
    run: Number(process.env.GITHUB_RUN_ID ?? 0),
    at: new Date().toISOString(),
    prompt: readEnv("CLAUDE_PROMPT"),
    state: state,
    reply: reply,
    activity: activity,
  });
  const request: SaveRequest = {
    message: "chore:새 이슈 대화 기록",
    content: Buffer.from(JSON.stringify(thread, null, 2)).toString("base64"),
    branch: LOG_BRANCH,
  };
  // 내용을 못 읽은 파일의 sha 를 보내면 GitHub 가 앞선 대화를 새 대화로 덮는다
  if (response.content !== "") {
    request.sha = response.sha;
  }
  process.stdout.write(JSON.stringify(request));
}

const [command, path, ...rest]: string[] = process.argv.slice(2);
if (command === "history") {
  printHistory(path);
} else if (command === "large-file-sha") {
  printLargeFileSha(path);
} else if (command === "put") {
  const [state, reply, activity]: string[] = rest;
  printSaveRequest(path, state, reply, activity);
}
