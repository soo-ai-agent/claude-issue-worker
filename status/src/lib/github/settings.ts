import { queryOptions } from "@tanstack/react-query";

import { fetchTextFile, saveTextFile, type TextFile } from "@/lib/github/contents";
import { parseSettings, writeSettings } from "@/utils/settings-file";

/** 엔진이 읽는 작업 저장소의 설정 파일입니다. */
export const SETTINGS_PATH: string = ".github/claude.yml";

const settingsQueryKeys = {
  file: ["settings-file"] as const,
};

export interface SettingsFile {
  readonly text: string;
  readonly values: Readonly<Record<string, string>>;
}

async function fetchSettingsFile(): Promise<SettingsFile> {
  const file: TextFile | null = await fetchTextFile(SETTINGS_PATH, null);
  const text: string = file === null ? "" : file.text;
  return { text: text, values: parseSettings(text) };
}

/** 바로 앞에 다시 읽어 고쳐 씁니다. 화면을 연 뒤 누가 고친 값을 덮지 않기 위해서입니다. */
export async function saveSettings(changes: Readonly<Record<string, string>>): Promise<void> {
  const file: TextFile | null = await fetchTextFile(SETTINGS_PATH, null);
  await saveTextFile({
    path: SETTINGS_PATH,
    text: writeSettings(file === null ? "" : file.text, changes),
    sha: file === null ? null : file.sha,
    message: `chore:대시보드에서 설정 변경 (${Object.keys(changes).join(", ")})`,
    branch: null,
  });
}

/** 설정 파일 조회의 옵션입니다. 여러 feature 의 조회 hook 이 이 옵션 하나를 써서 캐시를 함께 써요. */
export function settingsFileOptions() {
  return queryOptions({ queryKey: settingsQueryKeys.file, queryFn: fetchSettingsFile });
}
