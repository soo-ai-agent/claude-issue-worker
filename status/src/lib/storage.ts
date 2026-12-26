// 저장소가 막히거나 가득 차면 브라우저가 예외를 던지고, 삼킬지는 부르는 쪽이 정한다
export function readStored(key: string): string | null {
  return window.localStorage.getItem(key);
}

export function writeStored(key: string, value: string): void {
  window.localStorage.setItem(key, value);
}

export function removeStored(key: string): void {
  window.localStorage.removeItem(key);
}

export function readStoredKeys(): string[] {
  return Object.keys(window.localStorage);
}

export function isStoredEvent(event: StorageEvent, key: string): boolean {
  return event.storageArea === window.localStorage && event.key === key;
}
