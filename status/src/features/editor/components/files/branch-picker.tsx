import type { ChangeEvent, JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { type BranchPickerView, useBranchPicker } from "@/features/editor/hooks/use-branch-picker";
import type { BranchOption } from "@/features/editor/utils/branch-options";
import styles from "./files.module.css";

interface BranchPickerProps {
  readonly defaultBranch: string;
  // 지금 보는 브랜치
  readonly branch: string;
}

/** 어느 코드를 볼지 고릅니다. 기본 코드와, 열린 이슈마다 그 이슈의 작업 코드예요. 고른 것은 주소에 남아요. */
export function BranchPicker({defaultBranch, branch}: BranchPickerProps): JSX.Element {
  const picker: BranchPickerView = useBranchPicker(defaultBranch, branch);
  return (
    <div className={styles.picker}>
      <label htmlFor="files-branch">어느 코드를 볼까요?</label>
      <select id="files-branch" value={branch} onChange={(event: ChangeEvent<HTMLSelectElement>): void => picker.pick(event.target.value)}>
        <option value={defaultBranch}>기본 코드 ({defaultBranch})</option>
        {/* 고른 값이 목록에 있어야 select 가 그 값을 보여 준다 */}
        {picker.isUnknown ? <option value={branch} disabled>볼 수 없는 코드</option> : <></>}
        {picker.options.map((option: BranchOption): JSX.Element => <option key={option.branch} value={option.branch}>{option.label}</option>)}
      </select>
      {picker.error === null ? <></> : <QueryErrorNotice error={picker.error} />}
    </div>
  );
}
