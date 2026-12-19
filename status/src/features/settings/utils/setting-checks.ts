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
