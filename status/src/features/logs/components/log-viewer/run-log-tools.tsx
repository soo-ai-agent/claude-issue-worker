import type { ChangeEvent } from "react";

import { Button } from "@/components/ui/button";
import type { RunLogResult } from "@/features/logs/hooks/use-run-log";
import styles from "@/features/logs/components/logs.module.css";
import { LogWrapToggle } from "./log-wrap-toggle";

interface RunLogToolsProps {
  log: RunLogResult;
  wrap: boolean;
  allOpen: boolean;
  onWrapChange: (wrap: boolean) => void;
  onToggleAllOpen: () => void;
}

export function RunLogTools({
  log,
  wrap,
  allOpen,
  onWrapChange,
  onToggleAllOpen,
}: RunLogToolsProps) {
  function handleQueryChange(event: ChangeEvent<HTMLInputElement>) {
    log.changeQuery(event.target.value);
  }

  function handleErrorsOnlyChange(event: ChangeEvent<HTMLInputElement>) {
    log.changeErrorsOnly(event.target.checked);
  }

  return (
    <div className={styles.tools}>
      <label className="sr-only" htmlFor="log-search">
        로그에서 찾기
      </label>
      <input
        id="log-search"
        type="search"
        placeholder="찾을 말"
        value={log.query}
        onChange={handleQueryChange}
      />
      <label className={styles.toggle}>
        <input type="checkbox" checked={log.errorsOnly} onChange={handleErrorsOnlyChange} />
        오류만 보기
      </label>
      <LogWrapToggle wrap={wrap} onChange={onWrapChange} />
      <span className={styles.count} aria-live="polite">
        <span className="data">{log.shownCount}</span>/<span className="data">{log.lineCount}</span>
        줄 · 오류 <span className="data">{log.errorCount}</span>줄
      </span>
      {log.isFiltering || log.sections.length < 2 ? null : (
        <Button className={styles.foldAll} onClick={onToggleAllOpen}>
          {allOpen ? "모두 접기" : "모두 펼치기"}
        </Button>
      )}
    </div>
  );
}
