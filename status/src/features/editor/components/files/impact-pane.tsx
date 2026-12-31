import type { JSX } from "react";
import type { PullRequest } from "@/types/github/pull-request";
import { RunChecks } from "@/features/editor/components/run-checks";
import { useFileAddress } from "@/features/editor/hooks/use-file-address";
import { CodeView } from "@/features/editor/types/code-view";
import { getCodePath } from "@/features/editor/utils/code-path";
import { BorrowedImpact, FileImpact } from "@/features/impact/components/file-impact";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "./files.module.css";
import baseStyles from "@/components/ui/base.module.css";

interface ImpactPaneProps {
  detail: IssueDetail | null;
  codeRef: string;
  path: string;
  draftPaths: string[];
  knownPaths: Set<string>;
  canRunTester: boolean;
}

export function ImpactPane({ detail, codeRef, path, draftPaths, knownPaths, canRunTester }: ImpactPaneProps): JSX.Element {
  const address = useFileAddress();
  const hasOtherDrafts: boolean = draftPaths.some((draftPath: string): boolean => draftPath !== path);
  const paths: string[] = address.isAllEdited && draftPaths.length > 0 ? draftPaths : [path];
  const pullRequest: PullRequest | null = detail?.pullRequest ?? null;
  const canStartTest: boolean = pullRequest?.state === "open" && canRunTester;
  const impactProps = {
    codeRef,
    paths,
    hasDraft: paths.some((shownPath: string): boolean => draftPaths.includes(shownPath)),
    knownPaths,
    getHref: (shownPath: string): string => getCodePath(address.branch, shownPath, null, CodeView.IMPACT),
  };

  return (
    <>
      {hasOtherDrafts ? (
        <fieldset className={styles.scope}>
          <legend>가운데에 둘 파일</legend>
          <label>
            <input type="radio" name="impact-scope" checked={!address.isAllEdited} onChange={(): void => address.open(path, CodeView.IMPACT, false)} />이 파일만
          </label>
          <label>
            <input type="radio" name="impact-scope" checked={address.isAllEdited} onChange={(): void => address.open(path, CodeView.IMPACT, true)} />
            <span>
              내가 고친 파일 <span className={baseStyles.data}>{draftPaths.length}</span>개 모두
            </span>
          </label>
        </fieldset>
      ) : (
        <></>
      )}
      {detail === null ? (
        <BorrowedImpact {...impactProps} />
      ) : (
        <FileImpact {...impactProps} pr={pullRequest?.number ?? null} emptyAction={canStartTest && pullRequest !== null ? <RunChecks pr={pullRequest.number} label="테스터 돌리기" /> : undefined} />
      )}
    </>
  );
}
