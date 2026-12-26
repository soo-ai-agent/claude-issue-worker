const POSITIVE_INTEGER: RegExp = /^[1-9][0-9]*$/;
const PLAIN_NUMBER: RegExp = /^\d+(\.\d+)?$/;

export function checkPositiveInteger(value: string): string | null {
  return value === "" || POSITIVE_INTEGER.test(value) ? null : "1 이상의 정수로 적어 주세요.";
}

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

export function checkNonNegativeNumber(value: string): string | null {
  return value === "" || PLAIN_NUMBER.test(value) ? null : "0 이상의 숫자로 적어 주세요. 예: 0.1";
}

export function checkRatio(value: string): string | null {
  if (value === "") {
    return null;
  }
  return PLAIN_NUMBER.test(value) && Number(value) <= 1 ? null : "0 에서 1 사이 숫자로 적어 주세요. 예: 0.1";
}
