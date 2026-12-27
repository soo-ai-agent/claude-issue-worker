import { StatusBadge } from "@/components/ui/status-badge";
import { Count } from "@/features/impact/components/count";
import { HopFiles } from "@/features/impact/components/hop-files";
import { HopTable } from "@/features/impact/components/hop-table";
import { UnresolvedImports } from "@/features/impact/components/unresolved-imports";
import type { Impact } from "@/features/impact/types/impact";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import { COVERAGE_BADGE } from "@/features/impact/utils/coverage-badge";
import { groupByHop } from "@/features/impact/utils/impact";
import styles from "./impact-section.module.css";

const OPEN_FILE_LIMIT = 30;

export function ImpactView({
  impact,
  headSha,
  isOpen,
}: {
  impact: Impact;
  headSha: string;
  isOpen: boolean;
}) {
  const badge = COVERAGE_BADGE[impact.coverage];
  const isCut = impact.coverage === ImpactCoverage.TRUNCATED || impact.files.length < impact.total;
  return (
    <div className={styles.stack}>
      <p className={styles.summary}>
        <span>
          고친 파일 <Count value={impact.changed} />개 중 <Count value={impact.tracked} />개 추적 →
          영향 <Count value={impact.total} />개
          {impact.total === 0 ? null : (
            <>
              {" · "}그중 테스트 <Count value={impact.tests} />개 ·{" "}
              <Count value={impact.hops.length} />
              단계
            </>
          )}
        </span>
        <StatusBadge tone={badge.tone} label={badge.label} />
      </p>
      {impact.sha === headSha ? null : (
        <p className={styles.notice}>
          이전 커밋 <code className="data">{impact.sha.slice(0, 7)}</code> 기준이에요.
          {isOpen && " 테스터가 다시 돌면 새로 계산돼요."}
        </p>
      )}
      {impact.coverage === ImpactCoverage.PARTIAL && (
        <div className={styles.notice}>
          <p>목록에 빠진 파일이 있을 수 있어요.</p>
          {impact.reasons.length > 0 && (
            <ul className={styles.reasons}>
              {impact.reasons.map((reason, index) => (
                <li key={index} className="data">
                  {reason}
                </li>
              ))}
            </ul>
          )}
          {impact.unresolved.length > 0 && <UnresolvedImports impact={impact} />}
        </div>
      )}
      {impact.total === 0 ? (
        <p className={styles.none}>고친 파일을 가져다 쓰는 파일이 없어요.</p>
      ) : (
        <>
          {isCut && (
            <p className={styles.notice}>
              영향 받는 파일 <Count value={impact.total} />개 중 일부만 보여요. 숫자는 전체
              기준이에요.
            </p>
          )}
          <HopTable hops={impact.hops} />
          <div className={styles.groups}>
            {groupByHop(impact).map((group, index) => (
              <HopFiles
                key={group.hop.hop}
                group={group}
                isOpen={index === 0 && group.files.length <= OPEN_FILE_LIMIT}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
