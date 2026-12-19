/** GitHub 요청이 실패했을 때 던지는 오류입니다. status 0 은 GitHub 에 닿지 못한 경우입니다. */
export class ApiError extends Error {
  readonly status: number;
  // GitHub 이 응답 본문의 message 로 보낸 거절 이유. 없으면 빈 글자
  readonly reason: string;

  constructor(status: number, method: string, path: string, reason: string = "") {
    super(`${method} ${path} -> ${status}`);
    this.status = status;
    this.reason = reason;
  }
}
