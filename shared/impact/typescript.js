// 이 파일이 하는 일: import 를 읽고 풀어 줄 typescript 를 찾는다. 없거나 필요한 기능이 없으면 isSupported 가 false 다

function loadTypescript() {
  try {
    return require("typescript");
  } catch {
    return null;
  }
}

const ts = loadTypescript();

// ponytail: matchFiles 는 내부 API 다. typescript 가 이 함수를 빼면 종료 코드 2(미지원)로 꺼진다
const NEEDED_FUNCTIONS = ["preProcessFile", "resolveModuleName", "matchFiles"];

const isSupported = Boolean(ts) && NEEDED_FUNCTIONS.every((name) => typeof ts[name] === "function");

module.exports = { ts, isSupported };
