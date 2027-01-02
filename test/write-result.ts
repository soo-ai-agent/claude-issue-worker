// 쓰기: node write-result.ts <쓸 파일> <실행 번호> <PR 번호> <판정> <종료 코드> <테스트 명령> <캡처 폴더>
import fs from "node:fs";

// 대시보드의 status/src/types/shared.ts 가 같은 모양으로 읽는다
interface TestResult {
  run: number;
  pr: number;
  verdict: string;
  exitCode: number;
  command: string;
  at: string;
  captures: string[];
}

const [file, run, pr, verdict, exitCode, command, captureDir]: string[] = process.argv.slice(2);

function listCaptures(): string[] {
  if (!fs.existsSync(captureDir)) {
    return [];
  }
  const names: string[] = fs.readdirSync(captureDir, { recursive: true, encoding: "utf8" });
  const files: string[] = names.filter((name: string): boolean => fs.statSync(`${captureDir}/${name}`).isFile());
  return files.sort();
}

const result: TestResult = {
  run: Number(run),
  pr: Number(pr),
  verdict: verdict,
  exitCode: Number(exitCode),
  command: command,
  at: new Date().toISOString(),
  captures: listCaptures(),
};
fs.writeFileSync(file, JSON.stringify(result, null, 2) + "\n");
