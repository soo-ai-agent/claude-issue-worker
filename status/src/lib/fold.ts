import { readStored, removeStored, writeStored } from "@/lib/storage";

const FOLDED: string = "1";

/** 화면의 한 칸(왼쪽 메뉴, 파일 목록)을 접어 두었는지 이 브라우저에서 읽습니다. 저장소가 막혀 읽지 못하면 펴진 것으로 봐요. */
export function loadFolded(key: string): boolean {
  try {
    return readStored(key) === FOLDED;
  } catch {
    return false;
  }
}

/**
 * 접었는지를 이 브라우저에 저장합니다. 펴진 것이 기본값이라 펴면 저장한 것을 지워요.
 * 저장하지 못해도 알리지 않아요. 화면은 그대로 접히고, 새로 고치면 펴진 채로 열릴 뿐이에요.
 */
export function saveFolded(key: string, isFolded: boolean): void {
  try {
    if (isFolded) {
      writeStored(key, FOLDED);
    } else {
      removeStored(key);
    }
  } catch {
    // 위 설명대로 삼킨다
  }
}
