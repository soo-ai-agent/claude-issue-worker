import type { JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { Count } from "@/features/impact/components/count";
import { HopFiles } from "@/features/impact/components/hop-files";
import { HopTable } from "@/features/impact/components/hop-table";
import { UnresolvedImports } from "@/features/impact/components/unresolved-imports";
import type { Impact } from "@/features/impact/types/impact";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactGroup } from "@/features/impact/types/impact-group";
import { type CoverageBadge, COVERAGE_BADGE } from "@/features/impact/utils/coverage-badge";
import { groupByHop } from "@/features/impact/utils/impact";
import styles from "./impact-section.module.css";

// 1단계만 펼친다. 1단계도 파일이 이보다 많으면 접어 아래 구획(CI, 병합 관문)이 밀리지 않게 한다
const OPEN_FILE_LIMIT: number = 30;

/** 테스터가 계산한 영향 범위를 요약, 알림, 단계별 표와 파일 목록으로 그립니다. */
export function ImpactView({impact, headSha, isOpen}: { impact: Impact; headSha: string; isOpen: boolean }): JSX.Element {
  const badge: CoverageBadge = COVERAGE_BADGE[impact.coverage];
  const isCut: boolean = impact.coverage === ImpactCoverage.TRUNCATED || impact.files.length < impact.total;
  return (
    <div className={styles.stack}>
      <p className={styles.summary}>
        <span>
          고친 파일 <Count value={impact.changed} />개 중 <Count value={impact.tracked} />개 추적 → 영향 <Count value={impact.total} />개
          {impact.total === 0 ? <></> : <>{" · "}그중 테스트 <Count value={impact.tests} />개 · <Count value={impact.hops.length} />단계</>}
        </span>
        <StatusBadge tone={badge.tone} label={badge.label} />
      </p>
      {impact.sha === headSha
        ? <></>
        : <p className={styles.notice}>이전 커밋 <code className="data">{impact.sha.slice(0, 7)}</code> 기준이에요.{isOpen ? " 테스터가 다시 돌면 새로 계산돼요." : <></>}</p>}
      {impact.coverage === ImpactCoverage.PARTIAL
        ? (
          <div className={styles.notice}>
            <p>목록에 빠진 파일이 있을 수 있어요.</p>
            {impact.reasons.length > 0
              // 이유는 글 그대로가 값이고 따로 id 가 없다. 읽은 뒤 순서가 바뀌지 않아 차례를 key 로 쓴다
              ? <ul className={styles.reasons}>{impact.reasons.map((reason: string, index: number): JSX.Element => <li key={index} className="data">{reason}</li>)}</ul>
              : <></>}
            {impact.unresolved.length > 0 ? <UnresolvedImports impact={impact} /> : <></>}
          </div>
        )
        : <></>}
      {impact.total === 0
        ? <p className={styles.none}>고친 파일을 가져다 쓰는 파일이 없어요.</p>
        : (
          <>
            {isCut
              ? <p className={styles.notice}>영향 받는 파일 <Count value={impact.total} />개 중 일부만 보여요. 숫자는 전체 기준이에요.</p>
              : <></>}
            <HopTable hops={impact.hops} />
            <div className={styles.groups}>
              {groupByHop(impact).map((group: ImpactGroup, index: number): JSX.Element => (
                <HopFiles key={group.hop.hop} group={group} isOpen={index === 0 && group.files.length <= OPEN_FILE_LIMIT} />
              ))}
            </div>
          </>
        )}
    </div>
  );
}
