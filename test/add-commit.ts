import fs from "node:fs";

interface ImpactFile {
  version: number;
}

const [commit, indent]: string[] = process.argv.slice(2);
const { version, ...rest }: ImpactFile = JSON.parse(fs.readFileSync(0, "utf8"));
process.stdout.write(JSON.stringify({ version: version, sha: commit, ...rest }, null, Number(indent)) + "\n");
