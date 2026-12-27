import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import styles from "./settings.module.css";

interface McpServerAddFormProps {
  isSaving: boolean;
  onAdd: (name: string, where: string, onAdded: () => void) => string | null;
}

export function McpServerAddForm({ isSaving, onAdd }: McpServerAddFormProps) {
  const [name, setName] = useState("");
  const [where, setWhere] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function clear() {
    setName("");
    setWhere("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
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
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className={styles.field}>
        실행 명령이나 주소
        <input
          required
          placeholder="예: npx -y @modelcontextprotocol/server-filesystem . 또는 https://…"
          aria-describedby="mcp-where-help"
          value={where}
          onChange={(event) => setWhere(event.target.value)}
        />
      </label>
      <Button type="submit" data-variant="primary" disabled={isSaving}>
        {isSaving ? "추가하는 중…" : "추가"}
      </Button>
      <ul className={styles.formHelpRow}>
        <li id="mcp-name-help">이름은 영문, 숫자, -, _ 만 써요.</li>
        <li id="mcp-where-help">
          https:// 로 시작하면 주소, 아니면 실행할 명령이에요. 띄어쓰기가 든 인자는 .mcp.json 을
          직접 고쳐 주세요.
        </li>
      </ul>
      {problem === null ? null : (
        <p className={styles.problemRow} role="alert">
          {problem}
        </p>
      )}
    </form>
  );
}
