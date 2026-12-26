import { type ChangeEvent, type FormEvent, type JSX, useState } from "react";

import { Button } from "@/components/ui/button";
import styles from "./settings.module.css";

interface McpServerAddFormProps {
  readonly isSaving: boolean;
  // 서버를 더한다. 이름이 잘못됐으면 고칠 말을 돌려준다. onAdded 는 더한 뒤에 부른다
  readonly onAdd: (name: string, where: string, onAdded: () => void) => string | null;
}

/** MCP 서버 하나를 이름과 실행 명령(또는 주소)으로 더하는 폼입니다. */
export function McpServerAddForm({ isSaving, onAdd }: McpServerAddFormProps): JSX.Element {
  const [name, setName] = useState<string>("");
  const [where, setWhere] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);

  function clear(): void {
    setName("");
    setWhere("");
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setProblem(onAdd(name, where, clear));
  }

  return (
    <form className={styles.mcpAddForm} onSubmit={submit} aria-label="MCP 서버 추가">
      <label className={styles.field}>
        이름
        <input
          required
          placeholder="예: github"
          aria-describedby="mcp-name-help"
          value={name}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => setName(event.target.value)}
        />
      </label>
      <label className={styles.field}>
        실행 명령이나 주소
        <input
          required
          placeholder="예: npx -y @modelcontextprotocol/server-filesystem . 또는 https://…"
          aria-describedby="mcp-where-help"
          value={where}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => setWhere(event.target.value)}
        />
      </label>
      <Button type="submit" data-variant="primary" disabled={isSaving}>{isSaving ? "추가하는 중…" : "추가"}</Button>
      <ul className={styles.formHelpRow}>
        <li id="mcp-name-help">이름은 영문, 숫자, -, _ 만 써요.</li>
        <li id="mcp-where-help">
          https:// 로 시작하면 주소, 아니면 실행할 명령이에요. 띄어쓰기가 든 인자는 .mcp.json 을 직접 고쳐 주세요.
        </li>
      </ul>
      {problem === null ? null : <p className={styles.problemRow} role="alert">{problem}</p>}
    </form>
  );
}
