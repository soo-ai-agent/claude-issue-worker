// GitHub 요청이 왜 실패했는지 가려내고, 화면에 보일 문장으로 바꾼다
import { ApiError, InputError } from "@/lib/api-error";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

// 요청은 닿았지만 값이나 상태가 맞지 않아 GitHub 이 받지 않은 것
const REFUSAL_STATUSES = [405, 409, 422];

export function isRateLimit(error: Error): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  if (error.status === 429) {
    return true;
  }
  // 권한이 없을 때도 403 이 오므로 이유까지 본다. 예: "API rate limit exceeded"
  return error.status === 403 && /rate limit/i.test(error.reason);
}

export function isNotFound(error: Error | null): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function isNoAccess(error: Error | null): boolean {
  if (!(error instanceof ApiError) || isRateLimit(error)) {
    return false;
  }
  return error.status === 403 || error.status === 404;
}

export function isRefusal(error: Error): boolean {
  if (error instanceof InputError) {
    return true;
  }
  return error instanceof ApiError && REFUSAL_STATUSES.includes(error.status);
}

// 토큰을 다시 넣으면 나을 수 있는 실패인지. 토큰을 GitHub 이 받지 않았거나(401) 권한이 모자랄 때다
export function canTokenHelp(error: Error): boolean {
  const isTokenRefused = error instanceof ApiError && error.status === 401;
  return isTokenRefused || isNoAccess(error);
}

export function getErrorMessage(error: Error): string {
  if (error instanceof InputError) {
    return error.message;
  }
  if (!(error instanceof ApiError)) {
    return `화면을 그리지 못했어요: ${error.message}`;
  }
  if (error.status === 0) {
    return "GitHub 에 닿지 못했어요. 네트워크를 확인해 주세요.";
  }
  if (error.status === 401) {
    return "토큰이 끝났거나 맞지 않아요. 새 토큰을 넣어 주세요.";
  }
  if (isRateLimit(error)) {
    return getRateLimitMessage(error.resetAt);
  }
  if (isNotFound(error)) {
    return "찾지 못했어요 (404). 지워졌거나 토큰이 이 저장소를 볼 수 없어요.";
  }
  if (isNoAccess(error)) {
    return `토큰에 이 일을 할 권한이 없어요 (${error.status}). 토큰 화면의 「토큰에 담는 권한」을 확인해 주세요.`;
  }
  if (isRefusal(error)) {
    return `GitHub 이 거절했어요 (${error.status}): ${error.reason || "이유를 받지 못했어요"}`;
  }
  return `GitHub 이 요청을 처리하지 못했어요 (${error.status}). 잠시 뒤 다시 해 주세요.`;
}

function getRateLimitMessage(resetAt: string | null): string {
  if (resetAt === null) {
    return "GitHub 요청 한도에 닿았어요. 잠시 뒤 다시 해 주세요. 길게는 한 시간 걸려요.";
  }
  // getShortTimeText 는 해가 다르면 시각을 빼고 날짜만 적는다. 해를 넘겨 풀릴 때는 시각까지 다 적는다
  const isThisYear = new Date(resetAt).getFullYear() === new Date().getFullYear();
  const resetText = isThisYear ? getShortTimeText(resetAt) : getFullTimeText(resetAt);
  return `GitHub 요청 한도에 닿았어요. ${resetText} 에 풀려요. 그 뒤에 다시 해 주세요.`;
}
