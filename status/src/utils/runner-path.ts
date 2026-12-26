// GitHub 러너의 작업 폴더 /home/runner/work/<저장소>/<저장소>. 뒤에 / 가 오면 떼고, 폴더 자체면 "." 으로 써요
// 역슬래시에서도 멈춰요. JSON 원문의 \" 와 \n 을 삼키면 JSON 이 깨져요
const RUNNER_PATH_PATTERN: RegExp = /\/home\/runner\/work\/[^/\s"'`\\]+\/[^/\s"'`\\]+(?:\/|(?=[\s"'`:,)\]\\]|$))/g;

/**
 * 러너 작업 폴더 앞부분을 지워 저장소 안 상대 경로로 보여 줘요. /tmp 같은 다른 경로는 그대로예요.
 *
 * @example shortenRunnerPath("/home/runner/work/a/a/src/cart.js:3") // "src/cart.js:3"
 */
export function shortenRunnerPath(text: string): string {
  return text.replace(RUNNER_PATH_PATTERN, (found: string): string => (found.endsWith("/") ? "" : "."));
}
