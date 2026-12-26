/** 커밋 sha 는 앞 7자리만 보인다. 브랜치나 태그 이름은 그대로 둔다. */
export function shortRef(ref: string): string {
  return /^[0-9a-f]{40}$/.test(ref) ? ref.slice(0, 7) : ref;
}
