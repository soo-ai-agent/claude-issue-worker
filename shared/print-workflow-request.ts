const [branch, ...namesAndValues]: string[] = process.argv.slice(2);

const inputs: Record<string, string> = {};
for (const nameAndValue of namesAndValues) {
  // 값에도 = 가 들 수 있어 첫 = 에서만 나눈다
  const equalSign: number = nameAndValue.indexOf("=");
  const name: string = nameAndValue.slice(0, equalSign);
  const value: string = nameAndValue.slice(equalSign + 1);
  inputs[name] = value;
}
process.stdout.write(JSON.stringify({ ref: branch, inputs: inputs }));
