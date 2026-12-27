// /tmp/pr.json 에 받아 둔 PR 에서 값 하나를 꺼내 출력한다. 쓰기: read-pull-request.js <아래 fields 의 이름>
const fs = require("fs");

const fieldName = process.argv[2];
const pr = JSON.parse(fs.readFileSync("/tmp/pr.json", "utf8"));

// PR 을 올린 포크가 지워졌으면 저장소가 없다
let headRepository = "";
if (pr.head.repo) {
  headRepository = pr.head.repo.full_name;
}

let body = "";
if (pr.body) {
  body = pr.body;
}

const fields = {
  head_repository: headRepository,
  target_branch: pr.base.ref,
  source_branch: pr.head.ref,
  title_and_body: pr.title + "\n\n" + body,
};
console.log(fields[fieldName]);
