// 이 파일이 하는 일: 대시보드가 읽을 테스트 결과(result.json)를 쓴다.
// 쓰기: node write-result.js <쓸 파일> <실행 번호> <PR 번호> <판정> <종료 코드> <테스트 명령> <캡처 폴더>
const fs = require("fs");

const [file, run, pr, verdict, exitCode, command, captureDir] = process.argv.slice(2);

function listCaptures() {
  if (!fs.existsSync(captureDir)) {
    return [];
  }
  const names = fs.readdirSync(captureDir, { recursive: true });
  const files = names.filter((name) => fs.statSync(`${captureDir}/${name}`).isFile());
  return files.sort();
}

const result = {
  // 직접 돌린 실행에는 실행 번호가 없다
  run: Number(run) || null,
  pr: Number(pr),
  verdict: verdict,
  exitCode: Number(exitCode),
  command: command,
  at: new Date().toISOString(),
  captures: listCaptures(),
};
fs.writeFileSync(file, JSON.stringify(result, null, 2) + "\n");
