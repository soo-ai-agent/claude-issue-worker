import type { ComponentProps, JSX } from "react";
import type { PullRequest } from "@/types/github";
import { RunChecks } from "@/features/editor/components/run-checks";
import { useFileAddress, type FileAddress } from "@/features/editor/hooks/use-file-address";
import { CodeView } from "@/features/editor/types";
import { getCodePath } from "@/features/editor/utils/code-path";
import { BorrowedImpact, FileImpact, NoPullRequestImpact } from "@/features/impact/components/file-impact";
import type { IssueDetail } from "@/types/shared";
import styles from "./files.module.css";

interface ImpactPaneProps {
  detail: IssueDetail | null;
  codeRef: string;
  path: string;
  draftPaths: string[];
  knownPaths: Set<string>;
  canRunTester: boolean;
}

export function ImpactPane({ detail, codeRef, path, draftPaths, knownPaths, canRunTester }: ImpactPaneProps): JSX.Element {
  const address: FileAddress = useFileAddress();
  const hasOtherDrafts: boolean = draftPaths.some((draftPath: string): boolean => draftPath !== path);
  const paths: string[] = address.isAllEdited && draftPaths.length > 0 ? draftPaths : [path];
  const pullRequest: PullRequest | null = detail?.pullRequest ?? null;
  const impactProps: ComponentProps<typeof BorrowedImpact> = {
    codeRef,
    paths,
    hasDraft: paths.some((shownPath: string): boolean => draftPaths.includes(shownPath)),
    knownPaths,
    getHref: (shownPath: string): string => getCodePath(address.branch, shownPath, CodeView.IMPACT),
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
              내가 고친 파일 <span className="data">{draftPaths.length}</span>개 모두
            </span>
          </label>
        </fieldset>
      ) : (
        <></>
      )}
      {detail === null ? <BorrowedImpact {...impactProps} /> : <></>}
      {detail !== null && pullRequest === null ? <NoPullRequestImpact /> : <></>}
      {pullRequest !== null ? (
        <FileImpact
          {...impactProps}
          pr={pullRequest.number}
          isBorrowed={false}
          emptyAction={canRunTester && pullRequest.state === "open" ? <RunChecks pr={pullRequest.number} label="테스터 돌리기" /> : undefined}
        />
      ) : (
        <></>
      )}
    </>
  );
}
