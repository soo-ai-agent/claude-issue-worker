import fs from "node:fs";

const [reportFile, maxLengthText]: string[] = process.argv.slice(2);
const maxLength: number = Number(maxLengthText);
const report: string = fs.readFileSync(reportFile, "utf8");

if (report.length > maxLength) {
  process.stdout.write(report.slice(0, maxLength));
  process.stdout.write("\n\n_(보고가 길어 잘렸어요 — 전체는 잡 아티팩트 claude-out.txt)_");
} else {
  process.stdout.write(report);
}
