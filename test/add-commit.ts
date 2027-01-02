// 쓰기: node add-commit.ts <커밋> <들여쓸 칸 수, 0 이면 한 줄>
import fs from "node:fs";

interface ImpactFile {
  version: number;
}

const [commit, indent]: string[] = process.argv.slice(2);
const { version, ...rest }: ImpactFile = JSON.parse(fs.readFileSync(0, "utf8"));
process.stdout.write(JSON.stringify({ version: version, sha: commit, ...rest }, null, Number(indent)) + "\n");
