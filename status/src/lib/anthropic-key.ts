// ponytail: 저장소마다 나누지 않는다. 키는 사람에게 하나다
const KEY: string = "claude-dashboard-anthropic-key";

/** 이 브라우저에 저장한 Anthropic API 키입니다. 없으면 빈 글자입니다. */
export function loadAnthropicKey(): string {
  return localStorage.getItem(KEY) ?? "";
}

export function saveAnthropicKey(key: string): void {
  localStorage.setItem(KEY, key);
}

export function removeAnthropicKey(): void {
  localStorage.removeItem(KEY);
}
