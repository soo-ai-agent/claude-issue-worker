import fs from "node:fs";

const MAX_LENGTH: number = 300;

const [name, reportFile]: string[] = process.argv.slice(2);
const report: string = fs.readFileSync(reportFile, "utf8");

// 맞는 줄: REASON: 까닭, - **REASON: 까닭
const linePattern: RegExp = new RegExp("^[\\s#>*-]*" + name + ":[ \\t]*(.*)$", "m");
const match: RegExpExecArray | null = linePattern.exec(report);
if (match !== null) {
  process.stdout.write(match[1].trim().slice(0, MAX_LENGTH));
}
