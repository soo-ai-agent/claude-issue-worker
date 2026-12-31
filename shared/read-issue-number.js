const fs = require("fs");

// 맞는 이름: claude/issue-5
const WORK_BRANCH = /^claude\/issue-([1-9]\d{0,8})$/;

const head = JSON.parse(fs.readFileSync(0, "utf8")).head;
const match = WORK_BRANCH.exec(head.ref);
// 포크의 브랜치 이름은 남이 정하므로 이 저장소의 브랜치만 믿는다
const isOurBranch = head.repo.full_name === process.env.GITHUB_REPOSITORY;
if (isOurBranch && match !== null) {
  process.stdout.write(match[1]);
}
