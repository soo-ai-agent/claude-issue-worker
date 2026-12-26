import type { ChangeEvent, JSX } from "react";

import styles from "@/features/logs/components/logs.module.css";

/** 끄면 긴 줄을 … 로 잘라 한 줄씩, 켜면 줄을 바꿔 다 보여 줘요. */
export function LogWrapToggle({ wrap, onChange }: { wrap: boolean; onChange: (wrap: boolean) => void }): JSX.Element {
  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    onChange(event.target.checked);
  }

  return (
    <label className={styles.toggle}>
      <input type="checkbox" checked={wrap} onChange={handleChange} />
      긴 줄 펼치기
    </label>
  );
}
