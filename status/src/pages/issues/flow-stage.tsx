import { useParams } from "react-router-dom";

import { FlowStagePanel } from "@/features/dashboard/components/flow/flow-stage-panel";
import { findFlowStage } from "@/features/dashboard/utils/flow-stage";

export function FlowStageRoute() {
  const params = useParams();
  const stage = findFlowStage(params.stage);
  if (stage === null) {
    throw new Error("흐름에 없는 단계 주소로 이 화면이 열렸다");
  }
  return <FlowStagePanel stage={stage} />;
}
