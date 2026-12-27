// 방금 읽은 코멘트 한 쪽을 모으는 파일 끝에 더하고, 그 쪽에 든 코멘트 수를 출력한다
const fs = require("fs");

const ALL_COMMENTS_FILE = "/tmp/pr-comments.json";
const PAGE_FILE = "/tmp/pr-comments-page.json";

const allComments = JSON.parse(fs.readFileSync(ALL_COMMENTS_FILE, "utf8"));
const pageComments = JSON.parse(fs.readFileSync(PAGE_FILE, "utf8"));
fs.writeFileSync(ALL_COMMENTS_FILE, JSON.stringify(allComments.concat(pageComments)));
console.log(String(pageComments.length));
