import { queryOptions } from "@tanstack/react-query";

import { fetchTextFile, saveTextFile, type TextFile } from "@/lib/github/contents";
import { parseSettings, writeSettings } from "@/utils/settings-file";

export const SETTINGS_FILE_PATH: string = ".github/claude.yml";

const settingsQueryKeys = {
  file: ["settings-file"] as const,
};

export interface SettingsFile {
  readonly text: string;
  readonly values: Readonly<Record<string, string>>;
}

async function fetchSettingsFile(): Promise<SettingsFile> {
  const file: TextFile | null = await fetchTextFile(SETTINGS_FILE_PATH, null);
  const text: string = file === null ? "" : file.text;
  return { text: text, values: parseSettings(text) };
}

// 화면을 연 뒤 다른 사람이 고친 값을 덮지 않게 저장 바로 앞에 다시 읽는다
export async function saveSettings(changes: Readonly<Record<string, string>>): Promise<void> {
  const file: TextFile | null = await fetchTextFile(SETTINGS_FILE_PATH, null);
  await saveTextFile({
    path: SETTINGS_FILE_PATH,
    text: writeSettings(file === null ? "" : file.text, changes),
    sha: file === null ? null : file.sha,
    message: `chore:대시보드에서 설정 변경 (${Object.keys(changes).join(", ")})`,
    branch: null,
  });
}

export function settingsFileOptions() {
  return queryOptions({ queryKey: settingsQueryKeys.file, queryFn: fetchSettingsFile });
}
