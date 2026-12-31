const fs = require("fs");

const title = process.argv[2];
const comments = JSON.parse(fs.readFileSync("/tmp/pr-comments.json", "utf8"));

const commentsWithTitle = comments.filter((comment) => comment.body.startsWith("## " + title));
console.log(String(commentsWithTitle.length));
