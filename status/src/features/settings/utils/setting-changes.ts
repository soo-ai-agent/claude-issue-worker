export function getChangedSettings(
  edited: Record<string, string>,
  saved: Record<string, string>,
): Record<string, string> {
  const changes: Record<string, string> = {};
  for (const [name, value] of Object.entries(edited)) {
    const savedValue = saved[name] ?? "";
    if (value !== savedValue) {
      changes[name] = value;
    }
  }
  return changes;
}
