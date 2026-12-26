/** 지금 주소의 검색어에서 key 하나만 바꾼 "?…" 이에요. value 가 null 이면 지워요. */
export function searchWith(params: URLSearchParams, key: string, value: string | null): string {
  const next: URLSearchParams = new URLSearchParams(params);
  if (value === null) {
    next.delete(key);
  } else {
    next.set(key, value);
  }
  return `?${next.toString()}`;
}
