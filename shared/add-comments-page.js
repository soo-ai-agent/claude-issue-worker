const fs = require("fs");

const ALL_COMMENTS_FILE = "/tmp/pr-comments.json";
const PAGE_FILE = "/tmp/pr-comments-page.json";
// shared/github.py 의 BOT_LOGIN 과 같은 계정이어야 한다
const BOT_LOGIN = process.env.CLAUDE_BOT_LOGIN || "github-actions";

// GitHub 은 앱 계정의 이름 끝에 [bot] 을 붙이지만 설정에는 떼고 적기도 한다
function removeBotEnding(login) {
  return login.replace(/\[bot\]$/, "");
}

// 누구나 코멘트를 남길 수 있어, 제목만 보고 모으면 남이 쓴 글이 일꾼의 지시문에 들어간다
function isWrittenByEngine(comment) {
  const login = comment.user?.login ?? "";
  return removeBotEnding(login) === removeBotEnding(BOT_LOGIN);
}

const allComments = JSON.parse(fs.readFileSync(ALL_COMMENTS_FILE, "utf8"));
const pageComments = JSON.parse(fs.readFileSync(PAGE_FILE, "utf8"));
const engineComments = pageComments.filter(isWrittenByEngine);
fs.writeFileSync(ALL_COMMENTS_FILE, JSON.stringify(allComments.concat(engineComments)));
// 다음 쪽이 있는지를 이 수로 정하므로 거르기 전의 수를 출력한다
console.log(String(pageComments.length));
