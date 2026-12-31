import type { JSX } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { HopTable } from "@/features/impact/components/hop-table";
import type { Impact } from "@/features/impact/types/impact";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactFile } from "@/features/impact/types/impact-file";
import type { ImpactGroup } from "@/features/impact/types/impact-group";
import type { ImpactUnresolved } from "@/features/impact/types/impact-unresolved";
import { COVERAGE_BADGE } from "@/features/impact/utils/coverage-badge";
import { groupByHop, parseImpact } from "@/features/impact/utils/impact";
import { getTestFile, testQueryKeys } from "@/lib/github/tests";
import styles from "./impact-section.module.css";
import baseStyles from "@/components/ui/base.module.css";

const OPEN_FILE_LIMIT: number = 30;

interface ImpactSectionProps {
  pr: number;
  headSha: string;
  isOpen: boolean;
}

export function ImpactSection({ pr, headSha, isOpen }: ImpactSectionProps): JSX.Element {
  const impactQuery: UseQueryResult<Impact | null, Error> = useQuery({
    queryKey: testQueryKeys.impact(pr),
    queryFn: (): Promise<Impact | null> => getImpact(pr),
    refetchInterval: isOpen ? RELOAD_INTERVAL_MS : false,
  });
  const impact: Impact | null | undefined = impactQuery.data;
  return (
    <Section card={false} divided title="영향 범위" description="이 PR 이 고친 파일을 import 로 가져다 쓰는 파일이에요.">
      {impactQuery.isPending ? <QueryLoading /> : <></>}
      {impactQuery.isLoadingError ? <QueryErrorNotice error={impactQuery.error} /> : <></>}
      {impact === null ? (
        <EmptyState compact title="영향 범위를 계산하지 않았어요." description={isOpen ? "JS/TS 저장소가 아니거나 테스터가 아직 돌지 않았어요." : "JS/TS 저장소가 아니거나 테스터가 돌지 않았어요."} />
      ) : (
        <></>
      )}
      {impact !== null && impact !== undefined ? <ImpactView impact={impact} headSha={headSha} isOpen={isOpen} /> : <></>}
    </Section>
  );
}

async function getImpact(pr: number): Promise<Impact | null> {
  const text: string | null = await getTestFile(pr, "impact.json");
  return text === null ? null : parseImpact(text);
}

interface ImpactViewProps {
  impact: Impact;
  headSha: string;
  isOpen: boolean;
}

function ImpactView({ impact, headSha, isOpen }: ImpactViewProps): JSX.Element {
  const badge = COVERAGE_BADGE[impact.coverage];
  return (
    <div className={styles.stack}>
      <p className={styles.summary}>
        <span>
          고친 파일 <span className={baseStyles.data}>{impact.changed}</span>개 중 <span className={baseStyles.data}>{impact.tracked}</span>개 추적 → 영향{" "}
          <span className={baseStyles.data}>{impact.total}</span>개
          {impact.total > 0 ? (
            <>
              {" · "}그중 테스트 <span className={baseStyles.data}>{impact.tests}</span>개 · <span className={baseStyles.data}>{impact.hops.length}</span>
              단계
            </>
          ) : (
            <></>
          )}
        </span>
        <StatusBadge tone={badge.tone} label={badge.label} />
      </p>
      {impact.sha !== headSha ? (
        <p className={styles.notice}>
          이전 커밋 <code className={baseStyles.data}>{impact.sha.slice(0, 7)}</code> 기준이에요.
          {isOpen && " 테스터가 다시 돌면 새로 계산돼요."}
        </p>
      ) : (
        <></>
      )}
      {impact.coverage === ImpactCoverage.PARTIAL ? <MissingReasons impact={impact} /> : <></>}
      {impact.total === 0 ? <p className={styles.none}>고친 파일을 가져다 쓰는 파일이 없어요.</p> : <ImpactFiles impact={impact} />}
    </div>
  );
}

function MissingReasons({ impact }: { impact: Impact }): JSX.Element {
  return (
    <div className={styles.notice}>
      <p>목록에 빠진 파일이 있을 수 있어요.</p>
      {impact.reasons.length > 0 ? (
        <ul className={styles.reasons}>
          {impact.reasons.map(
            (reason: string, index: number): JSX.Element => (
              <li key={index} className={baseStyles.data}>
                {reason}
              </li>
            ),
          )}
        </ul>
      ) : (
        <></>
      )}
      {impact.unresolved.length > 0 ? <UnresolvedImports impact={impact} /> : <></>}
    </div>
  );
}

function UnresolvedImports({ impact }: { impact: Impact }): JSX.Element {
  const hiddenCount: number = impact.unresolvedCount - impact.unresolved.length;
  return (
    <details className={styles.fold}>
      <summary>어떤 import 인지 보기</summary>
      <ul className={styles.paths}>
        {impact.unresolved.map(
          (item: ImpactUnresolved, index: number): JSX.Element => (
            <li key={index}>
              <code>{item.from}</code>
              <span className={styles.arrow}> → </span>
              <code>{item.spec}</code>
            </li>
          ),
        )}
      </ul>
      {hiddenCount > 0 ? (
        <p className={styles.rest}>
          나머지 <span className={baseStyles.data}>{hiddenCount}</span>
          건은 싣지 않았어요.
        </p>
      ) : (
        <></>
      )}
    </details>
  );
}

function ImpactFiles({ impact }: { impact: Impact }): JSX.Element {
  const isListCut: boolean = impact.coverage === ImpactCoverage.TRUNCATED || impact.files.length < impact.total;
  return (
    <>
      {isListCut ? (
        <p className={styles.notice}>
          영향 받는 파일 <span className={baseStyles.data}>{impact.total}</span>개 중 일부만 보여요. 숫자는 전체 기준이에요.
        </p>
      ) : (
        <></>
      )}
      <HopTable hops={impact.hops} />
      <div className={styles.groups}>
        {groupByHop(impact).map(
          (group: ImpactGroup, index: number): JSX.Element => (
            <HopFiles key={group.hop.hop} group={group} isOpen={index === 0 && group.files.length <= OPEN_FILE_LIMIT} />
          ),
        )}
      </div>
    </>
  );
}

function HopFiles({ group, isOpen }: { group: ImpactGroup; isOpen: boolean }): JSX.Element {
  const { hop, files }: ImpactGroup = group;
  return (
    <details className={styles.fold} open={isOpen}>
      <summary>
        <span className={baseStyles.data}>{hop.hop}</span>
        단계 · 파일 <span className={baseStyles.data}>{hop.files}</span>개
        {files.length < hop.files ? (
          <>
            {" "}
            중 <span className={baseStyles.data}>{files.length}</span>개 표시
          </>
        ) : (
          <></>
        )}
      </summary>
      {files.length === 0 ? (
        <p className={styles.rest}>이 단계의 파일은 목록에 싣지 않았어요.</p>
      ) : (
        <ul className={styles.paths}>
          {files.map(
            (file: ImpactFile): JSX.Element => (
              <li key={file.path}>
                <code>{file.path}</code>
                {file.test ? <span className={styles.test}>테스트</span> : <></>}
              </li>
            ),
          )}
        </ul>
      )}
    </details>
  );
}
