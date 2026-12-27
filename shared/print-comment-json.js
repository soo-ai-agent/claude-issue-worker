// 글 파일을 GitHub 코멘트 요청의 본문(JSON)으로 바꿔 출력한다. 쓰기: print-comment-json.js <글 파일>
const fs = require("fs");

const textFile = process.argv[2];
const text = fs.readFileSync(textFile, "utf8");
process.stdout.write(JSON.stringify({ body: text }));
