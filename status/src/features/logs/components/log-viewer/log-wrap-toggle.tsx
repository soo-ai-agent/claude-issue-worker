import styles from "@/features/logs/components/logs.module.css";

interface LogWrapToggleProps {
  wrap: boolean;
  onChange: (wrap: boolean) => void;
}

export function LogWrapToggle({ wrap, onChange }: LogWrapToggleProps) {
  return (
    <label className={styles.toggle}>
      <input type="checkbox" checked={wrap} onChange={(event) => onChange(event.target.checked)} />
      긴 줄 펼치기
    </label>
  );
}
