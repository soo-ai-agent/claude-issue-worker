import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { useGetImpact } from "@/features/impact/hooks/use-get-impact";
import { type Impact, ImpactCoverage, type ImpactFile, type ImpactGroup, type ImpactHop, type ImpactUnresolved } from "@/features/impact/types/impact";
import { groupByHop } from "@/features/impact/utils/impact";
import { StatusTone } from "@/types/status-tone";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/features/impact/components/impact-section.module.css";

// 엔진이 프롬프트에 찍는 낱말(shared/impact.js 의 COVERAGE_LABEL)과 같다
export const COVERAGE_BADGE: Record<ImpactCoverage, { tone: StatusTone; label: string }> = {
  [ImpactCoverage.COMPLETE]: { tone: StatusTone.OK, label: "빠진 것 없음" },
  [ImpactCoverage.TRUNCATED]: { tone: StatusTone.WAITING, label: "목록 잘림" },
  [ImpactCoverage.PARTIAL]: { tone: StatusTone.WAITING, label: "빠졌을 수 있음" },
};

interface ImpactSectionProps {
  readonly pr: number;
  readonly headSha: string;
  /** PR 이 열려 있는지. 닫히거나 병합되면 테스터가 다시 돌지 않아 다시 읽지 않고, 「다시 돌면」 문구도 뺀다 */
  readonly isOpen: boolean;
}

function Count({ value }: { value: number }): JSX.Element {
  return <span className="data">{value}</span>;
}

// 경로와 spec 은 글로만 그린다. 기록 브랜치에서 온 값이라 링크로 쓰지 않는다
function Unresolved({ impact }: { impact: Impact }): JSX.Element {
  const rest: number = impact.unresolvedCount - impact.unresolved.length;
  return (
    <details className={styles.fold}>
      {/* 건수는 바로 위 이유 목록(엔진의 reasons)에 이미 있다 */}
      <summary>어떤 import 인지 보기</summary>
      <ul className={styles.paths}>
        {impact.unresolved.map((item: ImpactUnresolved, index: number) => (
          <li key={index}><code>{item.from}</code><span className={styles.arrow}> → </span><code>{item.spec}</code></li>
        ))}
      </ul>
      {rest > 0 ? <p className={styles.rest}>나머지 <Count value={rest} />건은 싣지 않았어요.</p> : null}
    </details>
  );
}

/** 단계마다 영향 받는 파일 수, 그중 테스트 수, 누적을 보여 주는 표입니다. */
export function HopTable({ hops }: { hops: readonly ImpactHop[] }): JSX.Element {
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table} aria-label="단계별 영향 받는 파일 수">
        <thead>
          <tr>
            <th scope="col">단계</th>
            <th scope="col">파일</th>
            <th scope="col">테스트</th>
            <th scope="col">누적</th>
          </tr>
        </thead>
        <tbody>
          {hops.map((hop: ImpactHop) => (
            <tr key={hop.hop}>
              <th scope="row" className={styles.hop}><span className="data">{hop.hop}</span>단계</th>
              <td>{hop.files}</td>
              <td>{hop.tests}</td>
              <td>{hop.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HopFiles({ group, isOpen }: { group: ImpactGroup; isOpen: boolean }): JSX.Element {
  const isCut: boolean = group.files.length < group.hop.files;
  return (
    <details className={styles.fold} open={isOpen}>
      <summary>
        <Count value={group.hop.hop} />단계 · 파일 <Count value={group.hop.files} />개
        {isCut ? <> 중 <Count value={group.files.length} />개 표시</> : null}
      </summary>
      {group.files.length === 0
        ? <p className={styles.rest}>이 단계의 파일은 목록에 싣지 않았어요.</p>
        : (
          <ul className={styles.paths}>
            {group.files.map((file: ImpactFile) => (
              <li key={file.path}>
                <code>{file.path}</code>
                {file.test ? <span className={styles.test}>테스트</span> : null}
              </li>
            ))}
          </ul>
        )}
    </details>
  );
}

// 1단계만 펼친다. 1단계도 파일이 이보다 많으면 접어 아래 구획(CI, 병합 관문)이 밀리지 않게 한다
const OPEN_FILE_LIMIT: number = 30;

function ImpactView({ impact, headSha, isOpen }: { impact: Impact; headSha: string; isOpen: boolean }): JSX.Element {
  const badge: { tone: StatusTone; label: string } = COVERAGE_BADGE[impact.coverage];
  const isCut: boolean = impact.coverage === ImpactCoverage.TRUNCATED || impact.files.length < impact.total;
  return (
    <div className={styles.stack}>
      <p className={styles.summary}>
        <span>
          고친 파일 <Count value={impact.changed} />개 중 <Count value={impact.tracked} />개 추적 → 영향 <Count value={impact.total} />개
          {impact.total === 0 ? null : <>{" · "}그중 테스트 <Count value={impact.tests} />개 · <Count value={impact.hops.length} />단계</>}
        </span>
        <StatusBadge tone={badge.tone} label={badge.label} />
      </p>
      {impact.sha === headSha
        ? null
        : <p className={styles.notice}>이전 커밋 <code className="data">{impact.sha.slice(0, 7)}</code> 기준이에요.{isOpen ? " 테스터가 다시 돌면 새로 계산돼요." : null}</p>}
      {impact.coverage === ImpactCoverage.PARTIAL
        ? (
          <div className={styles.notice}>
            <p>목록에 빠진 파일이 있을 수 있어요.</p>
            {impact.reasons.length > 0
              ? <ul className={styles.reasons}>{impact.reasons.map((reason: string, index: number) => <li key={index} className="data">{reason}</li>)}</ul>
              : null}
            {impact.unresolved.length > 0 ? <Unresolved impact={impact} /> : null}
          </div>
        )
        : null}
      {impact.total === 0
        ? <p className={styles.none}>고친 파일을 가져다 쓰는 파일이 없어요.</p>
        : (
          <>
            {isCut
              ? <p className={styles.notice}>영향 받는 파일 <Count value={impact.total} />개 중 일부만 보여요. 숫자는 전체 기준이에요.</p>
              : null}
            <HopTable hops={impact.hops} />
            <div className={styles.groups}>
              {groupByHop(impact).map((group: ImpactGroup, index: number) => (
                <HopFiles key={group.hop.hop} group={group} isOpen={index === 0 && group.files.length <= OPEN_FILE_LIMIT} />
              ))}
            </div>
          </>
        )}
    </div>
  );
}

function ImpactBody({ pr, headSha, isOpen }: ImpactSectionProps): JSX.Element {
  const impactQuery: UseQueryResult<Impact | null, Error> = useGetImpact(pr, isOpen);
  if (impactQuery.isPending) {
    return <QueryLoading />;
  }
  if (impactQuery.isLoadingError) {
    return <QueryErrorNotice error={impactQuery.error} />;
  }
  if (impactQuery.data === null) {
    return (
      <EmptyState
        compact
        title="영향 범위를 계산하지 않았어요."
        description={isOpen ? "JS/TS 저장소가 아니거나 테스터가 아직 돌지 않았어요." : "JS/TS 저장소가 아니거나 테스터가 돌지 않았어요."}
      />
    );
  }
  return <ImpactView impact={impactQuery.data} headSha={headSha} isOpen={isOpen} />;
}

/** PR 이 고친 파일을 import 로 가져다 쓰는 파일을 보여 주는 구획입니다. 테스터가 올린 impact.json 을 읽어요. */
export function ImpactSection({ pr, headSha, isOpen }: ImpactSectionProps): JSX.Element {
  return (
    <Section card={false} divided title="영향 범위" description="이 PR 이 고친 파일을 import 로 가져다 쓰는 파일이에요.">
      <ImpactBody pr={pr} headSha={headSha} isOpen={isOpen} />
    </Section>
  );
}
