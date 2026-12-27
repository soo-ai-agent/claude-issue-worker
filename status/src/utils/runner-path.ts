// 엔진이 도는 컴퓨터에서 저장소를 받아 둔 폴더. 예: /home/runner/work/web/web/
// 역슬래시까지 지우면 JSON 원문의 \" 와 \n 이 깨지므로 그 앞에서 멈춘다
const RUNNER_FOLDER =
  /\/home\/runner\/work\/[^/\s"'`\\]+\/[^/\s"'`\\]+(?:\/|(?=[\s"'`:,)\]\\]|$))/g;

// 로그의 긴 경로에서 그 폴더를 뗀다. 폴더 이름만 적힌 곳은 . 으로 쓴다
export function removeRunnerFolder(text: string): string {
  return text.replace(RUNNER_FOLDER, (found) => (found.endsWith("/") ? "" : "."));
}
