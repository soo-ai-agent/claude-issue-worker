// 이 파일이 하는 일: stdin 으로 받은 영향 범위 JSON 에 커밋(sha)을 더해 stdout 으로 낸다.
// 쓰기: node add-commit.js <커밋> <들여쓸 칸 수, 0 이면 한 줄>
const fs = require("fs");

const KNOWN_VERSION = 1;
const [commit, indent] = process.argv.slice(2);
const { version, ...rest } = JSON.parse(fs.readFileSync(0, "utf8"));

// 실패로 끝나면 부르는 쪽이 이 파일을 올리지 않는다
if (version !== KNOWN_VERSION || !commit) {
  process.exit(1);
}

const result = { version: version, sha: commit, ...rest };
process.stdout.write(JSON.stringify(result, null, Number(indent)) + "\n");
