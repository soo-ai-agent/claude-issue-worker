import { Button } from "@/components/ui/button";
import tableStyles from "@/components/ui/data-table.module.css";
import type { McpServerRow } from "@/features/settings/utils/mcp-server";
import styles from "./settings.module.css";

interface McpServerTableProps {
  rows: McpServerRow[];
  isSaving: boolean;
  onRemove: (name: string) => void;
}

export function McpServerTable({ rows, isSaving, onRemove }: McpServerTableProps) {
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table}>
        <caption className="sr-only">.mcp.json 에 등록된 MCP 서버 {rows.length}개</caption>
        <thead>
          <tr>
            <th scope="col">이름</th>
            <th scope="col">실행 명령이나 주소</th>
            <th scope="col">
              <span className="sr-only">동작</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td className={tableStyles.title}>{row.name}</td>
              <td className={`${tableStyles.code} ${styles.serverWhere}`}>{row.where}</td>
              <td>
                <div className={tableStyles.actions}>
                  <Button
                    data-variant="danger"
                    aria-label={`${row.name} 서버 빼기`}
                    disabled={isSaving}
                    onClick={() => onRemove(row.name)}
                  >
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
