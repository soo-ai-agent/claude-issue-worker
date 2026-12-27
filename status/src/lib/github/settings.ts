import { queryOptions } from "@tanstack/react-query";

import { fetchTextFile, saveTextFile } from "@/lib/github/contents";
import { parseSettings, writeSettings } from "@/utils/settings-file";

export const SETTINGS_FILE_PATH = ".github/claude.yml";

const settingsQueryKeys = {
  file: ["settings-file"] as const,
};

export interface SettingsFile {
  readonly text: string;
  readonly values: Readonly<Record<string, string>>;
}

async function fetchSettingsFile(): Promise<SettingsFile> {
  const file = await fetchTextFile(SETTINGS_FILE_PATH, null);
  const text = file === null ? "" : file.text;
  return { text: text, values: parseSettings(text) };
}

// 화면을 연 뒤 다른 사람이 고친 값을 덮지 않게 저장 바로 앞에 다시 읽는다
export async function saveSettings(changes: Readonly<Record<string, string>>) {
  const file = await fetchTextFile(SETTINGS_FILE_PATH, null);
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
