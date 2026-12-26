import type { JSX } from "react";

import type { LogListDay } from "@/features/logs/types/log-list-day";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { RunChange } from "@/features/logs/types/run-change";
import { LOG_COLUMN_COUNT } from "@/features/logs/utils/log-table";
import list from "./log-list.module.css";
import { LogRowView } from "./log-row-view";
import { LogUnreadRows } from "./log-unread-rows";

interface LogDayBodyProps {
  readonly day: LogListDay;
  readonly isChanging: boolean;
  readonly onChangeRun: (change: RunChange) => void;
}

export function LogDayBody({ day, isChanging, onChangeRun }: LogDayBodyProps): JSX.Element {
  return (
    <tbody>
      <tr className={list.day}>
        <th scope="colgroup" colSpan={LOG_COLUMN_COUNT}>{day.label}</th>
      </tr>
      {day.items.map((item: LogListItem): JSX.Element => (
        <LogRowView key={item.row.key} item={item} isChanging={isChanging} onChangeRun={onChangeRun} />
      ))}
      {day.unreadRowCount > 0 ? <LogUnreadRows rowCount={day.unreadRowCount} files={day.unreadFiles} /> : null}
    </tbody>
  );
}
