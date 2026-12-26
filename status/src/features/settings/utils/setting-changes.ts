/** 저장된 값과 달라진 칸만 고릅니다. 설정 파일에 보낼 내용이에요. */
export function changedSettings(edited: Readonly<Record<string, string>>, saved: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(edited).filter(([name, value]: [string, string]): boolean => value !== (saved[name] ?? "")),
  );
}
