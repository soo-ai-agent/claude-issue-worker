export function readBase64Text(base64: string): string {
  const bytes: Uint8Array = Uint8Array.from(atob(base64), (character: string) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function makeBase64Text(text: string): string {
  const bytes: Uint8Array = new TextEncoder().encode(text);
  return btoa(Array.from(bytes, (byte: number) => String.fromCharCode(byte)).join(""));
}
