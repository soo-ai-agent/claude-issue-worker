// 연 파일(또는 내가 고친 파일 모두)을 바꾸면 영향을 받는 파일
import { RunChecks } from "@/features/editor/components/run-checks";
import { useFileAddress } from "@/features/editor/hooks/use-file-address";
import { CodeView } from "@/features/editor/types";
import { getCodePath } from "@/features/editor/utils/code-path";
import { BorrowedImpact, FileImpact } from "@/features/impact/components/file-impact";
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

export function ImpactPane({
  detail,
  codeRef,
  path,
  draftPaths,
  knownPaths,
  canRunTester,
}: ImpactPaneProps) {
  const address = useFileAddress();
  const hasOtherDrafts = draftPaths.some((draftPath) => draftPath !== path);
  const paths = address.isAllEdited && draftPaths.length > 0 ? draftPaths : [path];
  const pullRequest = detail?.pullRequest ?? null;
  const impactProps = {
    codeRef,
    paths,
    isDirty: paths.some((shownPath) => draftPaths.includes(shownPath)),
    knownPaths,
    getHref: (shownPath: string) => getCodePath(address.branch, shownPath, null, CodeView.IMPACT),
  };

  return (
    <>
      {hasOtherDrafts && (
        <fieldset className={styles.scope}>
          <legend>가운데에 둘 파일</legend>
          <label>
            <input
              type="radio"
              name="impact-scope"
              checked={!address.isAllEdited}
              onChange={() => address.open(path, CodeView.IMPACT, false)}
            />
            이 파일만
          </label>
          <label>
            <input
              type="radio"
              name="impact-scope"
              checked={address.isAllEdited}
              onChange={() => address.open(path, CodeView.IMPACT, true)}
            />
            <span>
              내가 고친 파일 <span className="data">{draftPaths.length}</span>개 모두
            </span>
          </label>
        </fieldset>
      )}
      {detail === null ? (
        <BorrowedImpact {...impactProps} />
      ) : (
        <FileImpact
          {...impactProps}
          pr={pullRequest?.number ?? null}
          emptyAction={
            pullRequest?.state === "open" && canRunTester ? (
              <RunChecks pr={pullRequest.number} label="테스터 돌리기" />
            ) : undefined
          }
        />
      )}
    </>
  );
}
