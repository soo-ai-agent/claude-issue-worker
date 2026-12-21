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

/**
 * 마감일까지 남은 날 수입니다. 지났으면 음수입니다.
 * GitHub 은 고른 날짜를 그 날의 UTC 시각으로 보내므로 날짜 부분만 씁니다. 시간대에 따라 하루 밀리지 않게.
 *
 * @param dueOn - 마일스톤의 due_on (ISO 시각).
 * @param now - 기준 시각. 시험에서만 넘깁니다.
 */
export function daysUntil(dueOn: string, now: Date = new Date()): number {
  const [year, month, day]: number[] = dueOn.slice(0, 10).split("-").map(Number);
  const due: number = Date.UTC(year, month - 1, day);
  const today: number = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86_400_000);
}

/** 마감일을 "12월 31일" 꼴로 씁니다. 날짜 부분만 씁니다. */
export function dueDayText(dueOn: string): string {
  const [, month, day]: number[] = dueOn.slice(0, 10).split("-").map(Number);
  return `${month}월 ${day}일`;
}

/** 남은 날 수를 "D-3", "오늘 마감", "2일 지남" 꼴로 씁니다. */
export function dDayText(days: number): string {
  if (days === 0) {
    return "오늘 마감";
  }
  return days > 0 ? `D-${days}` : `${-days}일 지남`;
}
