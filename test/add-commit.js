// 쓰기: node add-commit.js <커밋> <들여쓸 칸 수, 0 이면 한 줄>
const fs = require("fs");

const KNOWN_VERSION = 1;
const [commit, indent] = process.argv.slice(2);
const { version, ...rest } = JSON.parse(fs.readFileSync(0, "utf8"));

if (version !== KNOWN_VERSION || !commit) {
  process.exit(1);
}

const result = { version: version, sha: commit, ...rest };
process.stdout.write(JSON.stringify(result, null, Number(indent)) + "\n");
