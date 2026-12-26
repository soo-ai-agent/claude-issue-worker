import type { JSX } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { TESTS_PATH } from "@/config/paths";

/** 볼 캡처가 없을 때의 안내입니다. */
export function CaptureGuide({ hasPr }: { readonly hasPr: boolean }): JSX.Element {
  return (
    <EmptyState
      title={hasPr ? "이 PR 에는 볼 캡처가 없어요." : "아직 테스트한 PR 이 없어 볼 캡처가 없어요."}
      description="화면 테스트가 캡처 폴더에 남긴 그림이 여기에 나와요."
      action={<Link className="button" to={`${TESTS_PATH}/settings`}>캡처 폴더 정하기</Link>}
    />
  );
}
