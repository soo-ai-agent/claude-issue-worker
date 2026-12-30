// 저장소가 막히거나 가득 차면 브라우저가 예외를 던지고, 삼킬지는 부르는 쪽이 정한다
export function readStored(key: string): string | null {
  return window.localStorage.getItem(key);
}

export function writeStored(key: string, value: string) {
  window.localStorage.setItem(key, value);
}

export function removeStored(key: string) {
  window.localStorage.removeItem(key);
}

export function readStoredKeys(): string[] {
  return Object.keys(window.localStorage);
}

export function isStoredEvent(event: StorageEvent, key: string): boolean {
  return event.storageArea === window.localStorage && event.key === key;
}

// 쓰던 글을 저장하는 열쇠. 「파일」 화면의 수정(features/editor/utils/drafts.ts)과 같은 머리로 시작해야
// 토큰을 지울 때 함께 지워진다. 예: claude-dashboard:drafts:owner/repo:issue-edit:12
export function getWritingKey(repository: string, name: string): string {
  return `claude-dashboard:drafts:${repository}:${name}`;
}

// 쓰던 글을 읽는다. 저장한 것이 없거나 저장소가 막힌 브라우저에서는 빈 글이다
export function loadStoredText(key: string): string {
  try {
    return readStored(key) ?? "";
  } catch {
    return "";
  }
}

// 쓰던 글을 저장한다. 빈 글이면 저장해 둔 것을 지운다
export function saveStoredText(key: string, text: string) {
  try {
    if (text === "") {
      removeStored(key);
    } else {
      writeStored(key, text);
    }
  } catch {
    // 저장소가 막혔거나 가득 찬 브라우저에서는 쓰던 글을 지키지 못한다
  }
}
