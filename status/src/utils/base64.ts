/**
 * base64 로 온 UTF-8 글을 문자열로 바꿉니다.
 *
 * @param base64 - GitHub 이 줄바꿈을 섞어 보내는 base64 문자열.
 * @returns 풀어낸 글.
 */
export function decodeBase64Text(base64: string): string {
  // atob 은 글자 하나를 바이트 하나로 돌려주므로, 한글은 바이트로 모아 UTF-8 로 다시 읽는다
  const bytes: Uint8Array = Uint8Array.from(atob(base64), (character: string) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/**
 * 문자열을 GitHub 에 올릴 base64 로 바꿉니다.
 *
 * @param text - 올릴 글.
 * @returns UTF-8 바이트를 base64 로 쓴 문자열.
 */
export function encodeBase64Text(text: string): string {
  const bytes: Uint8Array = new TextEncoder().encode(text);
  return btoa(Array.from(bytes, (byte: number) => String.fromCharCode(byte)).join(""));
}
