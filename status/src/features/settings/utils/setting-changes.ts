export function getChangedSettings(
  edited: Record<string, string>,
  saved: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(edited).filter(([name, value]) => value !== (saved[name] ?? "")),
  );
}
