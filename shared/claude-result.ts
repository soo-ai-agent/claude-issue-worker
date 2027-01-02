import { findLastResult, getResultText, readEvents } from "./claude-events.ts";

const NO_RESULT_TEXT: string = "(결과 텍스트 없음 — 잡 로그의 스트림 참조)";

const resultText: string = getResultText(findLastResult(readEvents()));
process.stdout.write(resultText === "" ? NO_RESULT_TEXT : resultText);
