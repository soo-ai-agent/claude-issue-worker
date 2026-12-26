import type { ChangeEvent, JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { type BranchPickerView, useBranchPicker } from "@/features/editor/hooks/use-branch-picker";
import type { BranchOption } from "@/features/editor/utils/branch-options";
import styles from "./files.module.css";

interface BranchPickerProps {
  readonly defaultBranch: string;
  readonly branch: string;
}

export function BranchPicker({defaultBranch, branch}: BranchPickerProps): JSX.Element {
  const picker: BranchPickerView = useBranchPicker(defaultBranch, branch);
  return (
    <div className={styles.picker}>
      <label htmlFor="files-branch">어느 코드를 볼까요?</label>
      <select id="files-branch" value={branch} onChange={(event: ChangeEvent<HTMLSelectElement>): void => picker.pick(event.target.value)}>
        <option value={defaultBranch}>기본 코드 ({defaultBranch})</option>
        {picker.isUnknown ? <option value={branch} disabled>볼 수 없는 코드</option> : <></>}
        {picker.options.map((option: BranchOption): JSX.Element => <option key={option.branch} value={option.branch}>{option.label}</option>)}
      </select>
      {picker.error === null ? <></> : <QueryErrorNotice error={picker.error} />}
    </div>
  );
}
