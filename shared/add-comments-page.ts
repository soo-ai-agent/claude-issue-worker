import fs from "node:fs";

export interface Comment {
  // GitHub 은 계정이 지워진 글의 user 를 null 로 줄 수 있다
  user: { login: string } | null;
  body: string;
}

const ALL_COMMENTS_FILE: string = "/tmp/pr-comments.json";
const PAGE_FILE: string = "/tmp/pr-comments-page.json";
// shared/github.py 의 BOT_LOGIN 과 같은 계정이어야 한다
const BOT_LOGIN: string = process.env.CLAUDE_BOT_LOGIN || "github-actions";

function readComments(file: string): Comment[] {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

// GitHub 은 앱 계정의 이름 끝에 [bot] 을 붙이지만 설정에는 떼고 적기도 한다
function removeBotEnding(login: string): string {
  return login.replace(/\[bot\]$/, "");
}

// 누구나 코멘트를 남길 수 있어, 제목만 보고 모으면 남이 쓴 글이 일꾼의 지시문에 들어간다
function isWrittenByEngine(comment: Comment): boolean {
  if (comment.user === null) {
    return false;
  }
  return removeBotEnding(comment.user.login) === removeBotEnding(BOT_LOGIN);
}

const pageComments: Comment[] = readComments(PAGE_FILE);
const engineComments: Comment[] = pageComments.filter(isWrittenByEngine);
const allComments: Comment[] = [...readComments(ALL_COMMENTS_FILE), ...engineComments];
fs.writeFileSync(ALL_COMMENTS_FILE, JSON.stringify(allComments));
// next-role.sh 는 이 수로 다음 쪽이 있는지 정하므로 거르기 전의 수여야 한다
console.log(String(pageComments.length));
