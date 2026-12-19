import type { JSX, ReactNode } from "react";

// ponytail: 대화 말풍선에 자주 나오는 `코드` 와 **굵게** 만 그린다. HTML 로 넣지 않아 안전하다. 표나 링크가 필요해지면 GitHub markdown API 로
const INLINE: RegExp = /(`[^`\n]+`|\*\*[^*\n]+\*\*)/g;

export function inlineParts(text: string): ReactNode[] {
  return text.split(INLINE).filter((part: string) => part !== "").map((part: string, index: number) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

/** 줄바꿈은 그대로 두고 줄 안의 코드와 굵은 글만 그립니다. */
export function ChatText({ text }: { readonly text: string }): JSX.Element {
  return <>{inlineParts(text)}</>;
}
