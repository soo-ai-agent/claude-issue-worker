/**
 * 브라우저 저장소(localStorage)를 읽고 쓰는 한 곳입니다. 다른 파일은 localStorage 를 바로 부르지 않아요.
 *
 * 저장소가 막혔거나(사생활 보호 모드) 가득 차면 브라우저가 예외를 던집니다. 여기서는 잡지 않고 그대로 던져요.
 * 못 쓴 것을 화면에 알려야 하는 곳(편집 중인 수정)이 있어서, 삼킬지는 부르는 쪽이 정합니다.
 */
export function readStored(key: string): string | null {
  return window.localStorage.getItem(key);
}

export function writeStored(key: string, value: string): void {
  window.localStorage.setItem(key, value);
}

export function removeStored(key: string): void {
  window.localStorage.removeItem(key);
}

/** 저장소에 있는 키를 모두 돌려줍니다. */
export function storedKeys(): string[] {
  return Object.keys(window.localStorage);
}

/** 다른 탭이 이 저장소를 바꿔서 난 이벤트인지 봅니다. */
export function isStoredEvent(event: StorageEvent, key: string): boolean {
  return event.storageArea === window.localStorage && event.key === key;
}
