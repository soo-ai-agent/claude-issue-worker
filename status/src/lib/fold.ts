import { loadStoredText, saveStoredText } from "@/lib/storage";

const FOLDED: string = "1";

export function loadFolded(key: string): boolean {
  return loadStoredText(key) === FOLDED;
}

export function saveFolded(key: string, isFolded: boolean): void {
  saveStoredText(key, isFolded ? FOLDED : "");
}
