// 방금 읽은 코멘트 한 쪽에서 엔진이 남긴 것만 모으는 파일 끝에 더하고, 그 쪽에 든 코멘트 수를 출력한다
const fs = require("fs");

const ALL_COMMENTS_FILE = "/tmp/pr-comments.json";
const PAGE_FILE = "/tmp/pr-comments-page.json";
// shared/github.py 의 BOT_LOGIN 과 같은 계정이다
const BOT_LOGIN = process.env.CLAUDE_BOT_LOGIN || "github-actions";

// GitHub 은 앱 계정의 이름 끝에 [bot] 을 붙인다. 설정에는 떼고 적기도 해서 떼고 견준다
function removeBotEnding(login) {
  return login.replace(/\[bot\]$/, "");
}

// 공개 저장소에는 누구나 코멘트를 남긴다. 제목만 보고 모으면 남이 리뷰 결과처럼 쓴 글이 일꾼의 지시문에 들어간다
function isWrittenByEngine(comment) {
  const login = comment.user?.login ?? "";
  return removeBotEnding(login) === removeBotEnding(BOT_LOGIN);
}

const allComments = JSON.parse(fs.readFileSync(ALL_COMMENTS_FILE, "utf8"));
const pageComments = JSON.parse(fs.readFileSync(PAGE_FILE, "utf8"));
const engineComments = pageComments.filter(isWrittenByEngine);
fs.writeFileSync(ALL_COMMENTS_FILE, JSON.stringify(allComments.concat(engineComments)));
// 다음 쪽이 있는지는 이 수로 안다. 그래서 거르기 전의 수를 출력한다
console.log(String(pageComments.length));
