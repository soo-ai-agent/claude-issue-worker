export function minutesSince(time: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(time).getTime()) / 60000));
}

export function dayText(time: string): string {
  return new Date(time).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

export function clockText(time: string): string {
  return new Date(time).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
}
