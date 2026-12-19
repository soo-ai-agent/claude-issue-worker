export function minutesSince(time: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(time).getTime()) / 60000));
}

export function dayText(time: string): string {
  return new Date(time).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

export function clockText(time: string): string {
  return new Date(time).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * 표나 목록에 쓰는 짧은 시각입니다. 가까울수록 짧게 씁니다.
 *
 * @param time - ISO 시각.
 * @param now - 기준 시각. 시험에서만 넘깁니다.
 * @returns 오늘이면 "14:05", 올해면 "3월 7일 14:05", 그 전이면 "2025년 3월 7일".
 */
export function shortTimeText(time: string, now: Date = new Date()): string {
  const date: Date = new Date(time);
  const clock: string = `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
  const isThisYear: boolean = date.getFullYear() === now.getFullYear();
  const isToday: boolean = isThisYear && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
  if (isToday) {
    return clock;
  }
  if (isThisYear) {
    return `${date.getMonth() + 1}월 ${date.getDate()}일 ${clock}`;
  }
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
}

/**
 * 짧은 시각에 마우스를 올렸을 때(title) 보일 온전한 시각입니다.
 *
 * @param time - ISO 시각.
 * @returns "2026년 3월 7일 14:05" 꼴.
 */
export function fullTimeText(time: string): string {
  const date: Date = new Date(time);
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 ${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}
