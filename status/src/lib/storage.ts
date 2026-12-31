// 저장소가 막히거나 가득 차면 브라우저가 예외를 던진다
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

// 토큰을 지울 때 이 머리로 찾아 함께 지운다. 예: claude-dashboard:drafts:owner/repo:issue-edit:12
export function getWritingKey(repository: string, name: string): string {
  return `claude-dashboard:drafts:${repository}:${name}`;
}

export function loadStoredText(key: string): string {
  try {
    return readStored(key) ?? "";
  } catch {
    return "";
  }
}

export function saveStoredText(key: string, text: string): void {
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
