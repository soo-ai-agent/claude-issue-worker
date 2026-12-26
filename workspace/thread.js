const fs = require("fs");

const LOG_BRANCH = "claude-workspace";
const HISTORY_TURNS = 10;
const TITLE_MAX_LENGTH = 60;
const TOOL_RESULT_MAX_LENGTH = 20000;
const REPLY_MAX_LENGTH = 4000;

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
  const turns = thread.turns.filter((turn) => turn.state !== "running").slice(-HISTORY_TURNS);
  if (turns.length === 0) {
    return;
  }
  process.stdout.write("## 앞선 대화\n\n");
  for (const turn of turns) {
    process.stdout.write(`사람: ${turn.prompt}\n\n너: ${turn.reply.slice(0, REPLY_MAX_LENGTH)}\n\n`);
  }
}

function readCommits(text) {
  return text.split("\n").filter(Boolean).map((line) => {
    const space = line.indexOf(" ");
    return { sha: line.slice(0, space), message: line.slice(space + 1) };
  });
}

function makeThread(env) {
  return {
    workspace: env.CLAUDE_WORKSPACE,
    branch: env.CLAUDE_BRANCH,
    folder: env.CLAUDE_FOLDER || "",
    title: env.CLAUDE_PROMPT.split("\n")[0].slice(0, TITLE_MAX_LENGTH),
    turns: [],
  };
}

function saveTurn(thread, turn) {
  const index = thread.turns.findIndex((savedTurn) => savedTurn.run === turn.run);
  if (index === -1) {
    thread.turns.push(turn);
  } else {
    thread.turns[index] = { ...turn, at: thread.turns[index].at };
  }
}

function printPutBody(recordName, text, sha) {
  const body = {
    message: `chore:작업 ${process.env.CLAUDE_WORKSPACE} ${recordName}`,
    content: Buffer.from(text).toString("base64"),
    branch: LOG_BRANCH,
    sha: sha,
  };
  process.stdout.write(JSON.stringify(body));
}

function printThreadPutBody(path, state, reply, activity, commitText) {
  const { sha, thread } = readThreadFile(path);
  const nextThread = thread || makeThread(process.env);
  saveTurn(nextThread, {
    run: Number(process.env.GITHUB_RUN_ID || 0),
    at: new Date().toISOString(),
    prompt: process.env.CLAUDE_PROMPT,
    state: state,
    reply: reply,
    activity: activity,
    commits: readCommits(commitText),
  });
  printPutBody("대화 기록", JSON.stringify(nextThread, null, 2), sha);
}

function cutToolResult(text) {
  if (typeof text !== "string" || text.length <= TOOL_RESULT_MAX_LENGTH) {
    return text;
  }
  return text.slice(0, TOOL_RESULT_MAX_LENGTH) + `\n… (${text.length - TOOL_RESULT_MAX_LENGTH}자 줄임)`;
}

function shortenToolResults(line) {
  try {
    const event = JSON.parse(line);
    for (const part of (event.message && event.message.content) || []) {
      if (part.type !== "tool_result") {
        continue;
      }
      part.content = Array.isArray(part.content)
        ? part.content.map((item) => ({ ...item, text: cutToolResult(item.text) }))
        : cutToolResult(part.content);
    }
    delete event.tool_use_result;
    return JSON.stringify(event);
  } catch (error) {
    return "";
  }
}

// GitHub 는 1MB 를 넘는 파일의 content 를 비워 보낸다
function printLargeFileSha(path) {
  const response = readResponse(path);
  if (response.sha && !response.content) {
    process.stdout.write(response.sha);
  }
}

function printLogPutBody(logPath, existingPath) {
  const lines = fs.readFileSync(logPath, "utf8").split("\n").map(shortenToolResults).filter(Boolean);
  printPutBody("전체 기록", lines.join("\n") + "\n", readResponse(existingPath).sha);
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
