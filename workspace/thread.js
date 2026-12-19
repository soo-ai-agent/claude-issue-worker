// 작업 공간의 대화 파일(기록 브랜치의 threads/<작업 공간>/<대화>.json)을 읽고 고친다.
//   history <GitHub contents 응답 파일>  → 앞선 대화를 프롬프트에 넣을 글로
//   put <응답 파일> <상태> <답> <활동> <커밋 목록>  → 이번 차례를 넣은 PUT 본문
//   log <stream-json 파일> <GitHub contents 응답 파일>  → 이번 차례의 전체 기록(logs/<작업 공간>/<대화>/<실행>.jsonl)을 올리는 PUT 본문
const fs = require("fs");

const HISTORY_TURNS = 10;
// 도구 결과 하나가 기록을 몇 MB 로 키우지 않게 자른다
const TOOL_RESULT_MAX_LENGTH = 20000;
const REPLY_MAX_LENGTH = 4000;

function readThreadFile(path) {
  try {
    const response = JSON.parse(fs.readFileSync(path, "utf8"));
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

function commitsOf(text) {
  return text.split("\n").filter(Boolean).map((line) => {
    const space = line.indexOf(" ");
    return { sha: line.slice(0, space), message: line.slice(space + 1) };
  });
}

function printPutBody(sha, thread, state, reply, activity, commitText) {
  const env = process.env;
  const next = thread || {
    workspace: env.CLAUDE_WORKSPACE,
    branch: env.CLAUDE_BRANCH,
    folder: env.CLAUDE_FOLDER || "",
    title: env.CLAUDE_PROMPT.split("\n")[0].slice(0, 60),
    turns: [],
  };
  const run = Number(env.GITHUB_RUN_ID || 0);
  const turn = {
    run: run,
    at: new Date().toISOString(),
    prompt: env.CLAUDE_PROMPT,
    state: state,
    reply: reply,
    activity: activity,
    commits: commitsOf(commitText),
  };
  const index = next.turns.findIndex((old) => old.run === run);
  if (index === -1) {
    next.turns.push(turn);
  } else {
    next.turns[index] = { ...turn, at: next.turns[index].at };
  }
  const body = {
    message: `chore:작업 공간 ${env.CLAUDE_WORKSPACE} 대화 기록`,
    content: Buffer.from(JSON.stringify(next, null, 2)).toString("base64"),
    branch: "claude-workspace",
    sha: sha,
  };
  process.stdout.write(JSON.stringify(body));
}

function cut(text) {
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
        ? part.content.map((item) => ({ ...item, text: cut(item.text) }))
        : cut(part.content);
    }
    delete event.tool_use_result;
    return JSON.stringify(event);
  } catch (error) {
    return "";
  }
}

// 기록 파일은 1MB 를 넘으면 content 없이 오므로 sha 만 읽는다
function readSha(path) {
  try {
    return JSON.parse(fs.readFileSync(path, "utf8")).sha;
  } catch (error) {
    return undefined;
  }
}

function printLogPutBody(logPath, existingPath) {
  const env = process.env;
  const text = fs.readFileSync(logPath, "utf8").split("\n").map(shortenToolResults).filter(Boolean).join("\n");
  const body = {
    message: `chore:작업 공간 ${env.CLAUDE_WORKSPACE} 전체 기록`,
    content: Buffer.from(text + "\n").toString("base64"),
    branch: "claude-workspace",
    sha: readSha(existingPath),
  };
  process.stdout.write(JSON.stringify(body));
}

const [command, path, ...rest] = process.argv.slice(2);
const { sha, thread } = readThreadFile(path);
if (command === "history") {
  printHistory(thread);
} else if (command === "put") {
  printPutBody(sha, thread, rest[0], rest[1], rest[2], rest[3]);
} else if (command === "log") {
  printLogPutBody(path, rest[0]);
}
