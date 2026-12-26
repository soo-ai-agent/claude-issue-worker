import { type JSX } from "react";

import { clearStoredDrafts } from "@/features/editor/hooks/use-drafts";
import { TokenSettings } from "@/features/token/components/token-settings";

/** 토큰 화면입니다. 토큰을 지우면 고치다 만 코드도 함께 지워요. 비공개 저장소의 코드가 함께 쓰는 컴퓨터에 남지 않게요. */
export function TokenRoute(): JSX.Element {
  return <TokenSettings onTokenRemoved={clearStoredDrafts} />;
}
