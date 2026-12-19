/**
 * 재작업 횟수처럼 양의 정수만 받는 항목을 검사합니다. 빈 값은 엔진 기본값이라 받습니다.
 *
 * @param value - 입력한 값.
 * @returns 잘못됐으면 고칠 말, 맞으면 null.
 */
export function checkPositiveInteger(value: string): string | null {
  return value === "" || /^[1-9][0-9]*$/.test(value) ? null : "1 이상의 정수로 적어 주세요.";
}

/**
 * 시간대 이름(Asia/Seoul, UTC 같은 IANA 이름)인지 검사합니다. 빈 값은 엔진 기본값이라 받습니다.
 *
 * @param value - 입력한 값.
 * @returns 잘못됐으면 고칠 말, 맞으면 null.
 */
export function checkTimeZone(value: string): string | null {
  if (value === "") {
    return null;
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return null;
  } catch {
    return "Asia/Seoul, UTC 같은 시간대 이름으로 적어 주세요.";
  }
}

/**
 * 0 이상의 숫자(소수 포함)만 받는 항목을 검사합니다. 빈 값은 엔진 기본값이라 받습니다.
 *
 * @param value - 입력한 값.
 * @returns 잘못됐으면 고칠 말, 맞으면 null.
 */
export function checkNonNegativeNumber(value: string): string | null {
  return value === "" || /^\d+(\.\d+)?$/.test(value) ? null : "0 이상의 숫자로 적어 주세요. 예: 0.1";
}

/**
 * 0 이상 1 이하의 비율만 받는 항목을 검사합니다. 빈 값은 엔진 기본값이라 받습니다.
 *
 * @param value - 입력한 값.
 * @returns 잘못됐으면 고칠 말, 맞으면 null.
 */
export function checkRatio(value: string): string | null {
  if (value === "") {
    return null;
  }
  return /^\d+(\.\d+)?$/.test(value) && Number(value) <= 1 ? null : "0 에서 1 사이 숫자로 적어 주세요. 예: 0.1";
}
