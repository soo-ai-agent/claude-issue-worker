import type { ReactNode } from "react";

import { RunChecks } from "@/features/editor/components/run-checks";
import type { WorkbenchView } from "@/features/editor/hooks/use-workbench";
import { getCodePath } from "@/features/editor/utils/code-path";
import styles from "./files.module.css";
import { CodeView, type ImpactSlot } from "@/features/editor/types";
import type { IssueDetail } from "@/types/shared";

interface ImpactPaneProps {
  view: Extract<WorkbenchView, { status: "success" }>;
  path: string;
  detail: IssueDetail | null;
  renderImpact: (slot: ImpactSlot) => ReactNode;
}

export function ImpactPane({ view, path, detail, renderImpact }: ImpactPaneProps) {
  const paths: string[] =
    view.address.isAllEdited && view.draftPaths.length > 0 ? view.draftPaths : [path];
  const isOnlyThisEdited = view.draftPaths.length === 1 && view.lists.editedPaths.has(path);
  return (
    <>
      {view.draftPaths.length === 0 || isOnlyThisEdited ? null : (
        <fieldset className={styles.scope}>
          <legend>가운데에 둘 파일</legend>
          <label>
            <input
              type="radio"
              name="impact-scope"
              checked={!view.address.isAllEdited}
              onChange={() => view.address.open(path, CodeView.IMPACT, false)}
            />
            이 파일만
          </label>
          <label>
            <input
              type="radio"
              name="impact-scope"
              checked={view.address.isAllEdited}
              onChange={() => view.address.open(path, CodeView.IMPACT, true)}
            />
            <span>
              내가 고친 파일 <span className="data">{view.draftPaths.length}</span>개 모두
            </span>
          </label>
        </fieldset>
      )}
      {renderImpact({
        pr: detail?.pullRequest?.number ?? null,
        isBorrowed: detail === null,
        codeRef: view.codeRef,
        paths,
        isDirty: paths.some((shown) => view.lists.editedPaths.has(shown)),
        knownPaths: view.lists.knownPaths,
        getHref: (shown) => getCodePath(view.address.branchParam, shown, null, CodeView.IMPACT),
        emptyAction:
          detail?.pullRequest?.state === "open" && view.block === null ? (
            <RunChecks pr={detail.pullRequest.number} label="테스터 돌리기" />
          ) : undefined,
      })}
    </>
  );
}
