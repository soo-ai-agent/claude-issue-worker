import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { FlowStagePanel } from "@/features/dashboard/components/flow/flow-stage-panel";
import type { Stage } from "@/features/dashboard/types/stage";
import { flowStageOf } from "@/features/dashboard/utils/flow-stage";

export function FlowStageRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  const stage: Stage | null = flowStageOf(params.stage);
  if (stage === null) {
    // 없는 단계 이름은 라우터의 loader 가 먼저 없는 주소로 알린다
    throw new Error("흐름에 없는 단계 주소로 이 화면이 열렸다");
  }
  return <FlowStagePanel stage={stage} />;
}
