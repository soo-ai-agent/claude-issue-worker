// 맞는 글의 보기: 1, 12
const POSITIVE_INTEGER: RegExp = /^[1-9][0-9]*$/;
// 맞는 글의 보기: 0, 2.5
const PLAIN_NUMBER: RegExp = /^\d+(\.\d+)?$/;

export function checkPositiveInteger(value: string): string {
  if (value === "" || POSITIVE_INTEGER.test(value)) {
    return "";
  }
  return "1 이상의 정수로 적어 주세요.";
}

export function checkNonNegativeNumber(value: string): string {
  if (value === "" || PLAIN_NUMBER.test(value)) {
    return "";
  }
  return "0 이상의 숫자로 적어 주세요. 예: 0.1";
}

export function checkRatio(value: string): string {
  const isRatio: boolean = PLAIN_NUMBER.test(value) && Number(value) <= 1;
  if (value === "" || isRatio) {
    return "";
  }
  return "0 에서 1 사이 숫자로 적어 주세요. 예: 0.1";
}

// 맞는 글의 보기: "", "frontend-fundamentals, ts-types"
const SKILL_NAMES: RegExp = /^([\w-][\w.-]*(\s*,\s*[\w-][\w.-]*)*)?$/;

export function checkKindLines(value: string): string {
  for (const line of value.split("\n")) {
    const name: string = line.split(":")[0];
    if (line.trim() !== "" && name.trim() === "") {
      return `「${line.trim()}」 줄에 이름이 없어요. 「이름: 지킬 것」처럼 적어 주세요.`;
    }
    // 이슈 본문은 쉼표로 이름을 나눈다
    if (name.includes(",")) {
      return `「${name.trim()}」 이름에는 쉼표를 쓸 수 없어요. 한 줄에 하나씩 적어 주세요.`;
    }
  }
  return "";
}

export function checkAreaLines(value: string): string {
  for (const line of value.split("\n")) {
    const skills: string = line.split(":").slice(1).join(":").trim();
    if (!SKILL_NAMES.test(skills)) {
      return `「${line.trim()}」 줄의 스킬 이름을 읽지 못했어요. 「백엔드: 스킬 이름」처럼 적고, 여러 개면 쉼표로 나눠 주세요.`;
    }
  }
  return checkKindLines(value);
}

export function checkTimeZone(value: string): string {
  if (value === "") {
    return "";
  }
  try {
    // 브라우저가 모르는 시간대면 오류가 난다
    new Intl.DateTimeFormat("en", { timeZone: value });
    return "";
  } catch {
    return "Asia/Seoul, UTC 같은 시간대 이름으로 적어 주세요.";
  }
}
