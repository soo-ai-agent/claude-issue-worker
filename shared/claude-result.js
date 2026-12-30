const { readEvents, findLastResult } = require("./claude-events");

const NO_RESULT_TEXT = "(결과 텍스트 없음 — 잡 로그의 스트림 참조)";

const lastResult = findLastResult(readEvents());
const resultText = lastResult ? lastResult.result : "";
process.stdout.write(resultText || NO_RESULT_TEXT);
