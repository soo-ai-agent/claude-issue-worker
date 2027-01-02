const MINUTE_MS: number = 60_000;
const DAY_MS: number = 24 * 60 * MINUTE_MS;

export function countMinutesSince(time: string): number {
  const passedMs: number = Date.now() - new Date(time).getTime();
  return Math.max(0, Math.floor(passedMs / MINUTE_MS));
}

export function getDayText(time: string): string {
  return new Date(time).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function getClockText(time: string): string {
  return new Date(time).toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function makeTwoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

function getHourMinute(date: Date): string {
  return `${makeTwoDigits(date.getHours())}:${makeTwoDigits(date.getMinutes())}`;
}

export function getShortTimeText(time: string, now: Date = new Date()): string {
  const date: Date = new Date(time);
  const clock: string = getHourMinute(date);
  const isThisYear: boolean = date.getFullYear() === now.getFullYear();
  const isToday: boolean = date.toDateString() === now.toDateString();
  if (isToday) {
    return clock;
  }
  if (isThisYear) {
    return `${date.getMonth() + 1}월 ${date.getDate()}일 ${clock}`;
  }
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
}

export function getFullTimeText(time: string): string {
  const date: Date = new Date(time);
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 ${getHourMinute(date)}`;
}

export function getTimeTextWithClock(time: string): string {
  const isThisYear: boolean = new Date(time).getFullYear() === new Date().getFullYear();
  return isThisYear ? getShortTimeText(time) : getFullTimeText(time);
}

// GitHub 은 마감일을 UTC 시각으로 보내므로, 시간대에 따라 하루 밀리지 않게 날짜 부분만 쓴다
export function countDaysUntil(dueOn: string, now: Date = new Date()): number {
  const [year, month, day]: number[] = dueOn.slice(0, 10).split("-").map(Number);
  const due: number = Date.UTC(year, month - 1, day);
  const today: number = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / DAY_MS);
}

export function getDueDayText(dueOn: string): string {
  const [, month, day]: number[] = dueOn.slice(0, 10).split("-").map(Number);
  return `${month}월 ${day}일`;
}

export function getDaysLeftText(days: number): string {
  if (days === 0) {
    return "오늘 마감";
  }
  if (days > 0) {
    return `D-${days}`;
  }
  return `${-days}일 지남`;
}
