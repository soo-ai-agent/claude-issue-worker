#!/bin/bash
# 종료 코드 2 로 끝나면 Claude Code 가 명령을 막고 stderr 의 이유를 Claude 에게 넘겨요

node -e '
const fs = require("fs");

let command = "";
try {
  command = String(JSON.parse(fs.readFileSync(0, "utf8")).tool_input.command || "");
} catch (error) {
  process.exit(0);
}

const wipeTargets = new Set(["/", "/*", "~", "~/", "~/*", ".", "./", "./*", "..", "../", "../*", "*",
  "$HOME", "$HOME/", "$HOME/*", "${HOME}", "${HOME}/",
  // 체크포인트도 .git 안에 있어서 .git 을 지우면 되돌릴 길이 사라져요
  ".git", "./.git", ".git/"]);

function isWipingEverything(segment) {
  const words = segment.trim().split(/\s+/).filter(Boolean);
  while (words[0] === "sudo" || words[0] === "command") {
    words.shift();
  }
  if (words[0] !== "rm") {
    return false;
  }
  const options = words.slice(1).filter((word) => word.startsWith("-"));
  const recursive = options.some((option) => option === "--recursive" || /^-[a-zA-Z]*[rR]/.test(option));
  return recursive && words.slice(1).some((word) => wipeTargets.has(word));
}

// git -C <폴더> reset --hard 처럼 git 과 하위 명령 사이에 낀 전역 옵션도 건너뛰어 봐요
const git = String.raw`\bgit(\s+-[cC]\s+\S+|\s+--\S+)*\s+`;
const dangerousPatterns = [
  [new RegExp(git + String.raw`restore\s+(.*\s)?(--worktree|-[a-zA-Z]*W[a-zA-Z]*)(\s.*)?\s\.\/?(\s|$)`), "git restore --worktree . 은 --staged 를 같이 써도 커밋하지 않은 변경을 모두 지워요."],
  [new RegExp(git + String.raw`push\b.*\s(--force|-[a-zA-Z]*f[a-zA-Z]*|\+\S+)(\s|$)`), "git push --force 는 원격 기록을 지워요. 새 커밋으로 고쳐 주세요."],
  [new RegExp(git + String.raw`reset\s+(.*\s)?--hard\b`), "git reset --hard 는 커밋하지 않은 변경을 지워요."],
  [new RegExp(git + String.raw`clean\s+(.*\s)?-[a-zA-Z]*f`), "git clean -f 는 추적하지 않는 파일을 되살릴 수 없게 지워요."],
  [new RegExp(git + String.raw`checkout\s+(.*\s)?--\s+\.(\s|$)`), "git checkout -- . 은 커밋하지 않은 변경을 모두 지워요."],
  [new RegExp(git + String.raw`clean\s+(.*\s)?--force\b`), "git clean --force 는 추적하지 않는 파일을 되살릴 수 없게 지워요."],
  [new RegExp(git + String.raw`checkout\s+(.*\s)?\.\/?(\s|$)`), "git checkout . 은 커밋하지 않은 변경을 모두 지워요."],
  [new RegExp(git + String.raw`(checkout|switch)\s+(.*\s)?(-[a-zA-Z]*f[a-zA-Z]*|--force|--discard-changes)(\s|$)`), "git checkout -f 는 커밋하지 않은 변경을 지워요."],
  [new RegExp(git + String.raw`restore(?!.*\s(-S|--staged)(\s|$))\s+(.*\s)?\.\/?(\s|$)`), "git restore . 은 커밋하지 않은 변경을 모두 지워요. 되돌릴 파일을 콕 집어 주세요."],
  [new RegExp(git + String.raw`push\b.*\s(--delete|-[a-zA-Z]*d[a-zA-Z]*|:\S+)(\s|$)`), "git push --delete 와 git push origin :브랜치 는 원격 브랜치를 지워요."],
  [new RegExp(git + String.raw`branch\s+(.*\s)?-[a-zA-Z]*D[a-zA-Z]*(\s|$)`), "git branch -D 는 합치지 않은 커밋째 브랜치를 지워요."],
  [new RegExp(git + String.raw`branch\b(?=.*\s(-d|--delete)(\s|$))(?=.*\s(-f|--force)(\s|$))`), "git branch -d --force 는 합치지 않은 커밋째 브랜치를 지워요."],
  // 체크포인트(refs/claude/checkpoints)를 지우면 guard-edit.sh 가 남긴 되돌릴 길이 사라져요
  [new RegExp(git + String.raw`update-ref\s+(.*\s)?(-d|--stdin)(\s|$)`), "git update-ref -d 는 ref 를 지워요. 체크포인트도 이렇게 사라져요."],
  [new RegExp(git + String.raw`stash\s+(drop|clear)\b`), "git stash drop/clear 는 넣어 둔 변경을 지워요."],
  [/\bdrop\s+(table|database)\b/i, "DROP TABLE/DATABASE 는 데이터를 되살릴 수 없게 지워요."],
  [/\bchmod\s+(.*\s)?-[a-zA-Z]*R[a-zA-Z]*\s+(.*\s)?0?777\b/, "chmod -R 777 은 모든 파일을 누구나 쓰게 열어요."],
];

// 커밋 메시지에는 "drop table 문구 고침" 처럼 위험한 낱말이 들어도 돼요. $( ) 는 메시지 안에서도 실행돼요
const commitCommand = new RegExp(String.raw`^\s*` + git + String.raw`commit\b`);
// rm -rf "/" 처럼 따옴표를 쳐도, 줄 끝의 \ 로 줄을 나눠도 같은 명령이에요
const joinedCommand = command.replace(/\\\n/g, " ");
// 예: 2>&1, &>. 여기 든 & 는 명령을 나누지 않아요
const redirect = /\d*>&\d+|&>/g;
// 예: "/", \x27.git\x27. 빈칸이 든 따옴표는 찾을 글이나 코멘트라서 벗기지 않아요
const quotedWord = /(["\x27])([^\s;|&"\x27]*)\1/g;
const plainCommand = joinedCommand.replace(redirect, " ").replace(quotedWord, "$2");
const segments = plainCommand.split(/&&|\|\||[;|&\n]/)
  .filter((segment) => !commitCommand.test(segment) || /\$\(|`/.test(segment));

if (segments.some(isWipingEverything)) {
  console.error("훅이 막았어요: 루트, 홈, 저장소 전체를 지우는 rm -r 은 쓸 수 없어요. 지울 폴더를 콕 집어 주세요.");
  process.exit(2);
}
for (const [pattern, reason] of dangerousPatterns) {
  if (segments.some((segment) => pattern.test(segment))) {
    console.error(`훅이 막았어요: ${reason}`);
    process.exit(2);
  }
}
'
