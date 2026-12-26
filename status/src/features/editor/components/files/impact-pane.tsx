import type { JSX, ReactNode } from "react";

import { RunChecks } from "@/features/editor/components/run-checks";
import type { WorkbenchView } from "@/features/editor/hooks/use-workbench";
import { CodeView } from "@/features/editor/types/code-view";
import type { ImpactSlot } from "@/features/editor/types/impact-slot";
import { codePath } from "@/features/editor/utils/code-path";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "./files.module.css";

interface ImpactPaneProps {
  readonly view: Extract<WorkbenchView, { readonly status: "success" }>;
  readonly path: string;
  readonly detail: IssueDetail | null;
  readonly renderImpact: (slot: ImpactSlot) => ReactNode;
}

/** 「영향 범위」입니다. 이 파일만 볼지 내가 고친 파일을 모두 볼지 고르고, 그 파일들에서 번지는 범위를 그려요. */
export function ImpactPane({view, path, detail, renderImpact}: ImpactPaneProps): JSX.Element {
  const paths: readonly string[] = view.address.isAll && view.draftPaths.length > 0 ? view.draftPaths : [path];
  const isOnlyThisEdited: boolean = view.draftPaths.length === 1 && view.lists.editedPaths.has(path);
  return (
    <>
      {view.draftPaths.length === 0 || isOnlyThisEdited
        ? <></>
        : (
          <fieldset className={styles.scope}>
            <legend>가운데에 둘 파일</legend>
            <label>
              <input type="radio" name="impact-scope" checked={!view.address.isAll} onChange={(): void => view.address.open(path, CodeView.IMPACT, false)} />
              이 파일만
            </label>
            <label>
              <input type="radio" name="impact-scope" checked={view.address.isAll} onChange={(): void => view.address.open(path, CodeView.IMPACT, true)} />
              <span>내가 고친 파일 <span className="data">{view.draftPaths.length}</span>개 모두</span>
            </label>
          </fieldset>
        )}
      {renderImpact({
        pr: detail?.pullRequest?.number ?? null,
        // 기본 브랜치에는 제 PR 이 없다
        isBorrowed: detail === null,
        codeRef: view.codeRef,
        paths: paths,
        isDirty: paths.some((shown: string): boolean => view.lists.editedPaths.has(shown)),
        knownPaths: view.lists.knownPaths,
        hrefOf: (shown: string): string => codePath(view.address.branchParam, shown, null, CodeView.IMPACT),
        emptyAction: detail?.pullRequest?.state === "open" && view.block === null
          ? <RunChecks pr={detail.pullRequest.number} label="테스터 돌리기" />
          : undefined,
      })}
    </>
  );
}
