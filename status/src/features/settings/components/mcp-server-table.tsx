import type { JSX } from "react";

import { Button } from "@/components/ui/button";
import tableStyles from "@/components/ui/data-table.module.css";
import type { McpServerRow } from "@/features/settings/utils/mcp-server";
import styles from "./settings.module.css";

interface McpServerTableProps {
  readonly rows: readonly McpServerRow[];
  readonly isSaving: boolean;
  readonly onRemove: (name: string) => void;
}

/** 등록된 MCP 서버의 표입니다. */
export function McpServerTable({ rows, isSaving, onRemove }: McpServerTableProps): JSX.Element {
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table}>
        <caption className="sr-only">.mcp.json 에 등록된 MCP 서버 {rows.length}개</caption>
        <thead>
          <tr>
            <th scope="col">이름</th>
            <th scope="col">실행 명령이나 주소</th>
            <th scope="col"><span className="sr-only">동작</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row: McpServerRow): JSX.Element => (
            <tr key={row.name}>
              <td className={tableStyles.title}>{row.name}</td>
              {/* 두 클래스는 서로 다른 CSS 파일의 것이라 한 이름으로 묶지 못했다(다른 파일끼리 composes 하면 실리는 순서가 바뀐다) */}
              <td className={`${tableStyles.code} ${styles.serverWhere}`}>{row.where}</td>
              <td>
                <div className={tableStyles.actions}>
                  <Button data-variant="danger" aria-label={`${row.name} 서버 빼기`} disabled={isSaving} onClick={(): void => onRemove(row.name)}>
                    빼기
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
