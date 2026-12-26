export function getChangedSettings(edited: Readonly<Record<string, string>>, saved: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(edited).filter(([name, value]: [string, string]): boolean => value !== (saved[name] ?? "")),
  );
}
