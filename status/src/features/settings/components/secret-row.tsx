import type { JSX } from "react";
import { Link } from "react-router-dom";

import { TOKEN_PATH } from "@/config/paths";
import { CheckRow } from "@/features/settings/components/check-row";
import { StatusTone } from "@/types/status-tone";

const NAME: string = "Claude 로그인 키";
const PATH: string = "CLAUDE_CODE_OAUTH_TOKEN";

/** 설치 점검의 「Claude 로그인 키」 줄입니다. hasSecret 이 null 이면 토큰에 권한이 없어 알 수 없어요. */
export function SecretRow({ hasSecret }: { hasSecret: boolean | null }): JSX.Element {
  if (hasSecret === null) {
    return (
      <CheckRow
        name={NAME}
        path={PATH}
        detail={<>토큰에 Secrets 읽기 권한이 없어요. <Link to={TOKEN_PATH}>토큰 화면</Link>에서 더하면 확인할 수 있어요.</>}
        tone={StatusTone.IDLE}
        label="확인 못 함"
      />
    );
  }
  if (hasSecret) {
    return <CheckRow name={NAME} path={PATH} tone={StatusTone.OK} label="있음" />;
  }
  return (
    <CheckRow
      name={NAME}
      path={PATH}
      detail="저장소 Secret 에 없어요. 조직 Secret 으로 넣었다면 괜찮아요."
      tone={StatusTone.WAITING}
      label="저장소에 없음"
    />
  );
}
