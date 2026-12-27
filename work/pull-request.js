// 이 파일이 하는 일: PR 을 만들거나 고칠 때 GitHub 에 보낼 JSON 을 쓰고, GitHub 의 답에서 PR 번호를 꺼낸다.
const fs = require("fs");

function printNewPr(title, sourceBranch, targetBranch, bodyFile) {
  const body = fs.readFileSync(bodyFile, "utf8");
  process.stdout.write(
    JSON.stringify({ title: title, head: sourceBranch, base: targetBranch, body: body }),
  );
}

function printNewBody(bodyFile) {
  const body = fs.readFileSync(bodyFile, "utf8");
  process.stdout.write(JSON.stringify({ body: body }));
}

// GitHub 이 오류로 답하면 JSON 이 아니거나 다른 모양일 수 있다. 그때는 null 이다
function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return null;
  }
}

function printFirstNumber(prListFile) {
  const prs = readJson(prListFile);
  if (Array.isArray(prs) && prs.length > 0) {
    process.stdout.write(String(prs[0].number));
  }
}

function printCreatedNumber(responseFile) {
  const pr = readJson(responseFile);
  if (pr && pr.number) {
    process.stdout.write(String(pr.number));
  } else {
    console.error(fs.readFileSync(responseFile, "utf8"));
  }
}

const [command, ...values] = process.argv.slice(2);
if (command === "new-pr") {
  const [title, sourceBranch, targetBranch, bodyFile] = values;
  printNewPr(title, sourceBranch, targetBranch, bodyFile);
} else if (command === "new-body") {
  const [bodyFile] = values;
  printNewBody(bodyFile);
} else if (command === "first-number") {
  const [prListFile] = values;
  printFirstNumber(prListFile);
} else if (command === "created-number") {
  const [responseFile] = values;
  printCreatedNumber(responseFile);
}
