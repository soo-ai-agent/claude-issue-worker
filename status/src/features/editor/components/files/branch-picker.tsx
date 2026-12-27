import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { useBranchPicker } from "@/features/editor/hooks/use-branch-picker";
import styles from "./files.module.css";

interface BranchPickerProps {
  defaultBranch: string;
  branch: string;
}

export function BranchPicker({ defaultBranch, branch }: BranchPickerProps) {
  const picker = useBranchPicker(defaultBranch, branch);
  return (
    <div className={styles.picker}>
      <label htmlFor="files-branch">어느 코드를 볼까요?</label>
      <select
        id="files-branch"
        value={branch}
        onChange={(event) => picker.pick(event.target.value)}
      >
        <option value={defaultBranch}>기본 코드 ({defaultBranch})</option>
        {picker.isUnknown && (
          <option value={branch} disabled>
            볼 수 없는 코드
          </option>
        )}
        {picker.options.map((option) => (
          <option key={option.branch} value={option.branch}>
            {option.label}
          </option>
        ))}
      </select>
      {picker.error === null ? null : <QueryErrorNotice error={picker.error} />}
    </div>
  );
}
