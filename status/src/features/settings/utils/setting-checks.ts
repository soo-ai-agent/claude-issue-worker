// 설정 칸에 적은 글을 확인한다. 틀렸으면 고칠 말을, 맞거나 비어 있으면 null 을 돌려준다

// 맞는 글의 보기: 1, 12
const POSITIVE_INTEGER = /^[1-9][0-9]*$/;
// 맞는 글의 보기: 0, 2.5
const PLAIN_NUMBER = /^\d+(\.\d+)?$/;

export function checkPositiveInteger(value: string): string | null {
  if (value === "" || POSITIVE_INTEGER.test(value)) {
    return null;
  }
  return "1 이상의 정수로 적어 주세요.";
}

export function checkNonNegativeNumber(value: string): string | null {
  if (value === "" || PLAIN_NUMBER.test(value)) {
    return null;
  }
  return "0 이상의 숫자로 적어 주세요. 예: 0.1";
}

export function checkRatio(value: string): string | null {
  const isRatio = PLAIN_NUMBER.test(value) && Number(value) <= 1;
  if (value === "" || isRatio) {
    return null;
  }
  return "0 에서 1 사이 숫자로 적어 주세요. 예: 0.1";
}

export function checkTimeZone(value: string): string | null {
  if (value === "") {
    return null;
  }
  try {
    // 브라우저가 모르는 시간대면 오류가 난다
    new Intl.DateTimeFormat("en", { timeZone: value });
    return null;
  } catch {
    return "Asia/Seoul, UTC 같은 시간대 이름으로 적어 주세요.";
  }
}
