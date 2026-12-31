export function addUnsentText(typedText: string, unsentText: string): string {
  return typedText === "" ? unsentText : `${unsentText}\n${typedText}`;
}
