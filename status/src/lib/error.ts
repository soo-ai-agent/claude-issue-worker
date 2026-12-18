import { ApiError } from "@/api/common/api-error";

/**
 * 오류를 화면에 보일 문장으로 바꿉니다.
 *
 * @param error - 요청이나 화면에서 난 오류.
 * @returns 사람이 읽을 문장.
 */
export function getErrorMessage(error: Error): string {
  if (!(error instanceof ApiError)) {
    return "화면을 그리지 못했어요. 브라우저 콘솔을 확인해 주세요.";
  }
  if (error.status === 0) {
    return "GitHub 에 닿지 못했어요. 네트워크를 확인해 주세요.";
  }
  if (error.status === 401) {
    return "토큰이 맞지 않아요. 조작 > 토큰에서 다시 넣어 주세요.";
  }
  if (error.status === 403 || error.status === 404) {
    return `토큰에 권한이 없거나 대상이 없어요 (${error.status}).`;
  }
  return `GitHub 에서 읽지 못했어요 (${error.status}).`;
}
