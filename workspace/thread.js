// 작업 공간의 대화 파일(기록 브랜치의 threads/<작업 공간>/<대화>.json)을 읽고 고친다.
//   history <GitHub contents 응답 파일>  → 앞선 대화를 프롬프트에 넣을 글로
//   put <응답 파일> <상태> <답> <활동> <커밋 목록>  → 이번 차례를 넣은 PUT 본문
const fs = require("fs");

const HISTORY_TURNS = 10;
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

const [command, path, ...rest] = process.argv.slice(2);
const { sha, thread } = readThreadFile(path);
if (command === "history") {
  printHistory(thread);
} else if (command === "put") {
  printPutBody(sha, thread, rest[0], rest[1], rest[2], rest[3]);
}
