// /tmp/pr-comments.json 에 모은 코멘트에서 앞선 회차의 지적을 뽑아, 일꾼의 지시문에 실을 글로 출력한다
// 쓰기: print-earlier-fix-requests.js <지적 코멘트의 제목>...
const fs = require("fs");

const titles = process.argv.slice(2);
const comments = JSON.parse(fs.readFileSync("/tmp/pr-comments.json", "utf8"));

function isFixRequest(comment) {
  return titles.some((title) => comment.body.startsWith("## " + title));
}

const fixRequests = comments.filter(isFixRequest);
// 마지막 지적은 이번에 고칠 일이라 뺀다. 지시문의 「작업」에 이미 들어 있다
const earlierRequests = fixRequests.slice(0, -1);

if (earlierRequests.length > 0) {
  console.log("## 앞선 회차의 지적\n");
  console.log(
    "아래는 이미 한 번씩 고치려 했던 지적이다. 같은 지적이 이번에도 있으면 지난번과 다른 방법으로 고쳐라.\n",
  );
}
earlierRequests.forEach((request, index) => {
  // 지적 글의 제목(## )이 지시문의 제목과 섞이지 않게 두 단계 낮춘다
  const textWithSmallerTitles = request.body.replace(/^## /gm, "#### ");
  console.log(`### ${index + 1}회차\n`);
  console.log(`${textWithSmallerTitles}\n`);
});
