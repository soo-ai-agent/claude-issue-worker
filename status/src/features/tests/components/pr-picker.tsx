import styles from "./tests.module.css";

interface PrPickerProps {
  prs: number[];
  // 주소에 적힌 PR 이 목록에 없으면 null. 아무것도 고르지 않은 채로 보인다
  picked: number | null;
  onPick: (pr: number) => void;
}

export function PrPicker({ prs, picked, onPick }: PrPickerProps) {
  return (
    <label className={styles.picker}>
      PR
      <select value={picked ?? ""} onChange={(event) => onPick(Number(event.target.value))}>
        {picked === null && (
          <option value="" disabled>
            고르기
          </option>
        )}
        {prs.map((pr) => (
          <option key={pr} value={pr}>
            #{pr}
          </option>
        ))}
      </select>
    </label>
  );
}
