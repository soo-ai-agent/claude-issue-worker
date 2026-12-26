// 역슬래시까지 지우면 JSON 원문의 \" 와 \n 이 깨지므로 그 앞에서 멈춘다
const RUNNER_FOLDER_PATTERN: RegExp = /\/home\/runner\/work\/[^/\s"'`\\]+\/[^/\s"'`\\]+(?:\/|(?=[\s"'`:,)\]\\]|$))/g;

export function removeRunnerFolder(text: string): string {
  return text.replace(RUNNER_FOLDER_PATTERN, (found: string): string => (found.endsWith("/") ? "" : "."));
}
