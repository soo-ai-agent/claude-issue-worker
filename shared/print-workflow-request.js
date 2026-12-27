// 워크플로를 돌려 달라는 GitHub 요청의 본문(JSON)을 출력한다. 쓰기: print-workflow-request.js <브랜치> [이름=값]...
const [branch, ...namesAndValues] = process.argv.slice(2);

const inputs = {};
for (const nameAndValue of namesAndValues) {
  // 값에도 = 가 들 수 있어 첫 = 에서만 나눈다
  const equalSign = nameAndValue.indexOf("=");
  const name = nameAndValue.slice(0, equalSign);
  const value = nameAndValue.slice(equalSign + 1);
  inputs[name] = value;
}
process.stdout.write(JSON.stringify({ ref: branch, inputs: inputs }));
