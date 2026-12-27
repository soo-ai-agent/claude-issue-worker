import { LOG_COLUMN_COUNT } from "@/features/logs/utils/log-table";
import list from "./log-list.module.css";
import { LogRowView } from "./log-row-view";
import { LogUnreadRows } from "./log-unread-rows";
import type { LogListDay, RunChange } from "@/features/logs/types";

interface LogDayBodyProps {
  day: LogListDay;
  isChanging: boolean;
  onChangeRun: (change: RunChange) => void;
}

export function LogDayBody({ day, isChanging, onChangeRun }: LogDayBodyProps) {
  return (
    <tbody>
      <tr className={list.day}>
        <th scope="colgroup" colSpan={LOG_COLUMN_COUNT}>
          {day.label}
        </th>
      </tr>
      {day.items.map((item) => (
        <LogRowView
          key={item.row.key}
          item={item}
          isChanging={isChanging}
          onChangeRun={onChangeRun}
        />
      ))}
      {day.unreadRowCount > 0 ? (
        <LogUnreadRows rowCount={day.unreadRowCount} files={day.unreadFiles} />
      ) : null}
    </tbody>
  );
}
