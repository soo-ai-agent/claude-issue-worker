import { readStored, removeStored, writeStored } from "@/lib/storage";

const FOLDED = "1";

export function loadFolded(key: string): boolean {
  try {
    return readStored(key) === FOLDED;
  } catch {
    return false;
  }
}

export function saveFolded(key: string, isFolded: boolean) {
  try {
    if (isFolded) {
      writeStored(key, FOLDED);
    } else {
      removeStored(key);
    }
  } catch {}
}
