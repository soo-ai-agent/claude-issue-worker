// GitHub 은 파일 내용을 base64 로 주고받는다. 한글이 깨지지 않게 UTF-8 바이트를 거쳐 바꾼다
export function readBase64Text(base64: string): string {
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function makeBase64Text(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const characters = Array.from(bytes, (byte) => String.fromCharCode(byte));
  return btoa(characters.join(""));
}
