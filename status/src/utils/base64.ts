// 한글이 깨지지 않게 UTF-8 바이트를 거친다
export function readBase64Text(base64: string): string {
  const bytes: Uint8Array<ArrayBuffer> = Uint8Array.from(atob(base64), (character: string): number => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function makeBase64Text(text: string): string {
  const bytes: Uint8Array<ArrayBuffer> = new TextEncoder().encode(text);
  const characters: string[] = Array.from(bytes, (byte: number): string => String.fromCharCode(byte));
  return btoa(characters.join(""));
}
