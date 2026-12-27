// 지금 주소의 조건은 두고 하나만 바꾼 링크를 만든다. value 가 null 이면 그 조건을 뺀다
export function makeNextSearch(params: URLSearchParams, key: string, value: string | null): string {
  const next = new URLSearchParams(params);
  if (value === null) {
    next.delete(key);
  } else {
    next.set(key, value);
  }
  return `?${next.toString()}`;
}
