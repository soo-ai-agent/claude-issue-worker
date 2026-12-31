const fs = require("fs");

const LOG_BRANCH = "claude-workspace";
const HISTORY_TURNS = 10;
const TITLE_MAX_LENGTH = 60;
const TOOL_RESULT_MAX_LENGTH = 20000;
const REPLY_MAX_LENGTH = 4000;
// 예: <!-- claude-options model=opus effort=high -->
const OPTIONS_AT_END = /\s*<!-- claude-options .* -->$/;

function readResponse(path) {
  try {
    return JSON.parse(fs.readFileSync(path, "utf8"));
  } catch (error) {
    return {};
  }
}

function readThreadFile(path) {
  try {
    const response = readResponse(path);
    const text = Buffer.from(response.content, "base64").toString("utf8");
    return { sha: response.sha, thread: JSON.parse(text) };
  } catch (error) {
    return { sha: undefined, thread: null };
  }
}

function printHistory(thread) {
  if (!thread) {
    return;
  }
  const finishedTurns = thread.turns.filter((turn) => turn.state !== "running");
  const lastTurns = finishedTurns.slice(-HISTORY_TURNS);
  if (lastTurns.length === 0) {
    return;
  }
  process.stdout.write("## 앞선 대화\n\n");
  for (const turn of lastTurns) {
    const reply = turn.reply.slice(0, REPLY_MAX_LENGTH);
    const prompt = turn.prompt.replace(OPTIONS_AT_END, "");
    process.stdout.write(`사람: ${prompt}\n\n너: ${reply}\n\n`);
  }
}

// GitHub 는 1MB 를 넘는 파일의 content 를 비워 보낸다
function printLargeFileSha(path) {
  const response = readResponse(path);
  if (response.sha && !response.content) {
    process.stdout.write(response.sha);
  }
}

// 이미 있는 파일을 고칠 때는 GitHub 가 지금 파일의 sha 를 요구한다. 새 파일이면 undefined 라 본문에서 빠진다
function printPutBody(recordName, text, sha) {
  const body = {
    message: `chore:작업 ${process.env.CLAUDE_WORKSPACE} ${recordName}`,
    content: Buffer.from(text).toString("base64"),
    branch: LOG_BRANCH,
    sha: sha,
  };
  process.stdout.write(JSON.stringify(body));
}

function readCommits(text) {
  const lines = text.split("\n").filter(Boolean);
  return lines.map((line) => {
    const space = line.indexOf(" ");
    return { sha: line.slice(0, space), message: line.slice(space + 1) };
  });
}

function makeThread(env) {
  const firstLine = env.CLAUDE_PROMPT.split("\n")[0];
  return {
    workspace: env.CLAUDE_WORKSPACE,
    branch: env.CLAUDE_BRANCH,
    folder: env.CLAUDE_FOLDER || "",
    title: firstLine.slice(0, TITLE_MAX_LENGTH),
    turns: [],
  };
}

function saveTurn(thread, turn) {
  const index = thread.turns.findIndex((savedTurn) => savedTurn.run === turn.run);
  if (index === -1) {
    thread.turns.push(turn);
    return;
  }
  const startedAt = thread.turns[index].at;
  thread.turns[index] = { ...turn, at: startedAt };
}

function printThreadPutBody(path, state, reply, activity, commitText) {
  const saved = readThreadFile(path);
  const thread = saved.thread || makeThread(process.env);
  saveTurn(thread, {
    run: Number(process.env.GITHUB_RUN_ID || 0),
    at: new Date().toISOString(),
    prompt: process.env.CLAUDE_PROMPT,
    state: state,
    reply: reply,
    activity: activity,
    commits: readCommits(commitText),
  });
  printPutBody("대화 기록", JSON.stringify(thread, null, 2), saved.sha);
}

function cutText(text) {
  if (typeof text !== "string" || text.length <= TOOL_RESULT_MAX_LENGTH) {
    return text;
  }
  const cutLength = text.length - TOOL_RESULT_MAX_LENGTH;
  return `${text.slice(0, TOOL_RESULT_MAX_LENGTH)}\n… (${cutLength}자 줄임)`;
}

function cutToolResult(content) {
  if (Array.isArray(content)) {
    return content.map((item) => ({ ...item, text: cutText(item.text) }));
  }
  return cutText(content);
}

function shortenToolResults(line) {
  try {
    const event = JSON.parse(line);
    const parts = (event.message && event.message.content) || [];
    for (const part of parts) {
      if (part.type === "tool_result") {
        part.content = cutToolResult(part.content);
      }
    }
    // 같은 도구 결과가 자르지 않은 채 한 번 더 들어 있다
    delete event.tool_use_result;
    return JSON.stringify(event);
  } catch (error) {
    return "";
  }
}

function printLogPutBody(logPath, existingPath) {
  const lines = fs.readFileSync(logPath, "utf8").split("\n");
  const shortLines = lines.map(shortenToolResults).filter(Boolean);
  const existing = readResponse(existingPath);
  printPutBody("전체 기록", shortLines.join("\n") + "\n", existing.sha);
}

const [command, path, ...rest] = process.argv.slice(2);
if (command === "history") {
  printHistory(readThreadFile(path).thread);
} else if (command === "large-file-sha") {
  printLargeFileSha(path);
} else if (command === "put") {
  const [state, reply, activity, commitText] = rest;
  printThreadPutBody(path, state, reply, activity, commitText);
} else if (command === "log") {
  const [existingPath] = rest;
  printLogPutBody(path, existingPath);
}
