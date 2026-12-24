import { ApiError, InputError } from "@/api/common/api-error";

// 토큰은 맞지만 GitHub 이 요청을 거절한 상태. 405 병합 불가, 409 머리 커밋 바뀜, 422 값 오류
const REFUSAL_STATUSES: readonly number[] = [405, 409, 422];

/** GitHub 요청 한도에 닿은 오류인지 봅니다. 토큰은 맞으므로 다시 넣으라고 하지 않아요. */
export function isRateLimit(error: Error): boolean {
  return error instanceof ApiError && (error.status === 429 || error.status === 403 && /rate limit/i.test(error.reason));
}

/** 대상(파일, 이슈, 워크플로)이 없다는 오류인지 봅니다. 화면마다 「없어요」 문장이 달라 문장은 화면이 고릅니다. */
export function isNotFound(error: Error | null): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** 토큰에 권한이 없거나 대상이 없다는 오류(403, 404)인지 봅니다. 요청 한도에 닿은 403 은 빼요. */
export function isNoAccess(error: Error | null): boolean {
  return error instanceof ApiError && (error.status === 403 || error.status === 404) && !isRateLimit(error);
}

/** 토큰 문제가 아니라 GitHub 이 요청 내용을 거절한 오류인지 봅니다. */
export function isRefusal(error: Error): boolean {
  return error instanceof InputError || error instanceof ApiError && REFUSAL_STATUSES.includes(error.status);
}

/** 토큰이 맞고 요청도 거절되지 않았는데 GitHub 쪽에서 실패한 오류(5xx 등)인지 봅니다. 토큰을 다시 넣어도 낫지 않아요. */
export function isServerFailure(error: Error): boolean {
  return error instanceof ApiError && error.status !== 0 && error.status !== 401
    && !isRateLimit(error) && !isNoAccess(error) && !isRefusal(error);
}

/**
 * 오류를 화면에 보일 문장으로 바꿉니다.
 *
 * @param error - 요청이나 화면에서 난 오류.
 * @returns 사람이 읽을 문장.
 */
export function getErrorMessage(error: Error): string {
  if (error instanceof InputError) {
    return error.message;
  }
  if (!(error instanceof ApiError)) {
    // 원인을 화면에서 바로 알 수 있게 메시지를 붙인다
    return `화면을 그리지 못했어요: ${error.message}`;
  }
  if (error.status === 0) {
    return "GitHub 에 닿지 못했어요. 네트워크를 확인해 주세요.";
  }
  if (error.status === 401) {
    return "토큰이 맞지 않아요.";
  }
  if (isRateLimit(error)) {
    return "GitHub 요청 한도에 닿았어요. 몇 분 뒤 다시 열어 주세요.";
  }
  if (isNoAccess(error)) {
    return `토큰에 권한이 없거나 대상이 없어요 (${error.status}).`;
  }
  if (isRefusal(error)) {
    return `GitHub 이 거절했어요 (${error.status}): ${error.reason || "이유를 받지 못했어요"}`;
  }
  // 읽기와 쓰기(저장, 보내기)가 함께 쓰는 문장이라 「읽지 못했어요」라고 하지 않는다
  return `GitHub 이 요청을 처리하지 못했어요 (${error.status}). 잠시 뒤 다시 해 주세요.`;
}
