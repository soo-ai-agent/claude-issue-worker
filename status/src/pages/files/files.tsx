import type { ChangeEvent, JSX } from "react";
import type { Repository } from "@/types/github/repository";
import type { Board } from "@/types/board";
import type { IssueDetail } from "@/types/issue-detail";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams, type NavigateFunction } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { findIssueNumber, getIssueBranch } from "@/config/dashboard";
import { FILES_PATH, getFilesPath } from "@/config/paths";
import styles from "@/features/editor/components/files/files.module.css";
import { Workbench } from "@/features/editor/components/files/workbench";
import { makeBranchOptions, type BranchOption } from "@/features/editor/utils/branch-options";
import { isNotFound } from "@/lib/error-message";
import { boardOptions } from "@/lib/github/board";
import { issueDetailOptions } from "@/lib/github/issue";
import { repositoryOptions } from "@/lib/github/repository";

export function FilesRoute(): JSX.Element {
  return (
    <div data-full-width="">
      <PageHeader title="파일" description="파일을 열어 고치고 커밋으로 올려요." />
      <Files />
    </div>
  );
}

function Files(): JSX.Element {
  const [searchParams] = useSearchParams();
  const repositoryQuery: UseQueryResult<Repository, Error> = useQuery(repositoryOptions());
  if (repositoryQuery.isPending) {
    return <QueryLoading />;
  }
  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }
  const defaultBranch: string = repositoryQuery.data.default_branch;
  const branch: string = searchParams.get("branch") ?? defaultBranch;
  return (
    <>
      <BranchPicker defaultBranch={defaultBranch} branch={branch} />
      <BranchFiles key={branch} defaultBranch={defaultBranch} branch={branch} />
    </>
  );
}

interface BranchProps {
  defaultBranch: string;
  branch: string;
}

function BranchPicker({ defaultBranch, branch }: BranchProps): JSX.Element {
  const navigate: NavigateFunction = useNavigate();
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());
  const isDefault: boolean = branch === defaultBranch;
  const issueNumber: number | null = isDefault ? null : findIssueNumber(branch);
  const options: BranchOption[] = makeBranchOptions(boardQuery.data?.issues ?? [], issueNumber);

  function openBranch(nextBranch: string): void {
    void navigate(getFilesPath(nextBranch === defaultBranch ? null : nextBranch));
  }

  return (
    <div className={styles.picker}>
      <label htmlFor="files-branch">어느 코드를 볼까요?</label>
      <select id="files-branch" value={branch} onChange={(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>): void => openBranch(event.target.value)}>
        <option value={defaultBranch}>기본 코드 ({defaultBranch})</option>
        {!isDefault && issueNumber === null ? (
          <option value={branch} disabled>
            볼 수 없는 코드
          </option>
        ) : (
          <></>
        )}
        {options.map(
          (option: BranchOption): JSX.Element => (
            <option key={option.branch} value={option.branch}>
              {option.label}
            </option>
          ),
        )}
      </select>
      {boardQuery.error !== null ? <QueryErrorNotice error={boardQuery.error} /> : <></>}
    </div>
  );
}

function BranchFiles({ defaultBranch, branch }: BranchProps): JSX.Element {
  if (branch === defaultBranch) {
    return <Workbench branch={branch} detail={null} />;
  }
  const issueNumber: number | null = findIssueNumber(branch);
  if (issueNumber !== null) {
    return <IssueFiles issueNumber={issueNumber} />;
  }
  return (
    <EmptyState
      compact
      title="여기서는 볼 수 없는 코드예요."
      description={
        <>
          <code className="data">{branch}</code> 는 기본 코드도, 이슈의 작업 코드도 아니에요.
        </>
      }
      action={
        <Link className="button" to={FILES_PATH}>
          기본 코드 보기
        </Link>
      }
    />
  );
}

function IssueFiles({ issueNumber }: { issueNumber: number }): JSX.Element {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useQuery(issueDetailOptions(issueNumber));
  if (detailQuery.isPending) {
    return <QueryLoading />;
  }
  if (detailQuery.isLoadingError && isNotFound(detailQuery.error)) {
    return (
      <EmptyState
        compact
        title="이 이슈를 찾지 못했어요."
        description={
          <>
            이슈 <span className="data">#{issueNumber}</span> 가 이 저장소에 없어요. 위에서 다른 코드를 골라 주세요.
          </>
        }
      />
    );
  }
  if (detailQuery.isLoadingError) {
    return <QueryErrorNotice error={detailQuery.error} />;
  }
  return <Workbench branch={getIssueBranch(issueNumber)} detail={detailQuery.data} />;
}
