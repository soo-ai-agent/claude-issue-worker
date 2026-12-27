// /tmp/pr-comments.json 에 모은 코멘트 가운데 그 제목으로 시작하는 것을 센다. 쓰기: count-comments.js <제목>
const fs = require("fs");

const title = process.argv[2];
const comments = JSON.parse(fs.readFileSync("/tmp/pr-comments.json", "utf8"));

const commentsWithTitle = comments.filter((comment) => comment.body.startsWith("## " + title));
console.log(String(commentsWithTitle.length));
