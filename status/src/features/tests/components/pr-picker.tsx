import styles from "./tests.module.css";

interface PrOption {
  pr: number;
  // 이 PR 을 낳은 이슈의 번호. 모르면 null
  issue: number | null;
}

interface PrPickerProps {
  options: PrOption[];
  // 주소에 적힌 PR 이 목록에 없으면 null. 아무것도 고르지 않은 채로 보인다
  picked: number | null;
  onPick: (pr: number) => void;
}

export function PrPicker({ options, picked, onPick }: PrPickerProps) {
  return (
    <label className={styles.picker}>
      PR
      <select value={picked ?? ""} onChange={(event) => onPick(Number(event.target.value))}>
        {picked === null && (
          <option value="" disabled>
            고르기
          </option>
        )}
        {options.map((option) => (
          <option key={option.pr} value={option.pr}>
            {makeOptionText(option)}
          </option>
        ))}
      </select>
    </label>
  );
}

// 사용자는 이슈로 일을 맡기므로 PR 번호 옆에 이슈 번호를 함께 적는다. 예: 「#12 · 이슈 #9」
function makeOptionText({ pr, issue }: PrOption): string {
  return issue === null ? `#${pr}` : `#${pr} · 이슈 #${issue}`;
}
