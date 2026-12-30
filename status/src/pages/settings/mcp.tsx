// 「설정 › MCP 서버」 화면. 작업 저장소의 .mcp.json 에 적힌 서버를 보여 주고, 더하고, 뺀다
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import tableStyles from "@/components/ui/data-table.module.css";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { REPOSITORY } from "@/config/dashboard";
import styles from "@/features/settings/components/settings.module.css";
import {
  addMcpServer,
  checkMcpServerName,
  makeMcpServerRows,
  type McpServerRow,
  removeMcpServer,
} from "@/features/settings/utils/mcp-server";
import { type McpServers, mcpServersOptions, saveMcpServers } from "@/lib/github/setup";

const SECRETS_URL = `https://github.com/${REPOSITORY}/settings/secrets/actions`;

export function SettingsMcpRoute() {
  const serversQuery = useQuery(mcpServersOptions());
  if (serversQuery.isPending) {
    return <QueryLoading />;
  }
  if (serversQuery.isLoadingError) {
    return <QueryErrorNotice error={serversQuery.error} />;
  }
  return <McpSettings servers={serversQuery.data} />;
}

function McpSettings({ servers }: { servers: McpServers }) {
  const queryClient = useQueryClient();
  // 「빼기」를 누른 서버의 이름. 확인 창이 열려 있는 동안만 있다
  const [removingName, setRemovingName] = useState<string>();
  const save = useMutation({
    mutationFn: saveMcpServers,
    onSettled: () => queryClient.invalidateQueries({ queryKey: mcpServersOptions().queryKey }),
  });
  const rows = makeMcpServerRows(servers);

  function closeConfirm() {
    setRemovingName(undefined);
  }

  function add(name: string, where: string, onAdded: () => void) {
    save.mutate(addMcpServer(servers, name, where), { onSuccess: onAdded });
  }

  function remove(name: string) {
    save.mutate(removeMcpServer(servers, name), { onSettled: closeConfirm });
  }

  return (
    <>
      <Section
        title="등록된 서버"
        description="Claude 에게 도구를 더해 주는 프로그램이에요. 일꾼, 테스터, 「대화로 작업」이 묻지 않고 써요."
      >
        <p className={styles.warning} role="note">
          <strong>토큰은 직접 적지 마세요.</strong> 서버 목록은 커밋돼 누구나 볼 수 있어요. 토큰
          자리에는 <code>${"{이름}"}</code> 처럼 적고, 실제 값은 Actions Secret{" "}
          <code>CLAUDE_MCP_ENV</code> 에 한 줄에 하나씩 <code>이름=값</code> 으로 적어 두세요.{" "}
          <a href={SECRETS_URL} target="_blank" rel="noopener noreferrer">
            GitHub 에서 Secret 넣기<span className="sr-only"> (새 탭)</span>
          </a>
        </p>
        {/* 빈 상태 칸은 뒤에 형제가 있으면 아래를 띄운다. 늘 그려 두는 알림 자리 때문에 띄우지 않게 따로 감싼다 */}
        <div>
          {rows.length === 0 ? (
            <EmptyState
              title="아직 등록된 MCP 서버가 없어요."
              description="없어도 엔진은 잘 돌아요."
            />
          ) : (
            <ServerTable rows={rows} isSaving={save.isPending} onRemove={setRemovingName} />
          )}
        </div>
        {/* 알림 자리를 늘 그려 두고 글만 바꿔야 화면 낭독기가 빠짐없이 읽는다 */}
        <p role="status" className={styles.done}>
          {save.isSuccess &&
            "기본 브랜치의 .mcp.json 에 커밋했어요. 일꾼과 테스터는 다음 실행부터, 이미 만든 「대화로 작업」 브랜치는 기본 브랜치를 병합한 뒤부터 써요."}
        </p>
        {save.isError && <QueryErrorNotice error={save.error} />}
      </Section>
      {removingName !== undefined && (
        <ConfirmDialog
          title={`${removingName} 서버를 뺄까요?`}
          confirmLabel="빼기"
          isPending={save.isPending}
          onConfirm={() => remove(removingName)}
          onClose={closeConfirm}
        >
          <p>
            .mcp.json 에서 이 서버를 지우고 기본 브랜치에 커밋해요. 일꾼과 테스터는 다음 실행부터,
            이미 만든 「대화로 작업」 브랜치는 기본 브랜치를 병합한 뒤부터 이 서버의 도구를 쓰지
            못해요.
          </p>
        </ConfirmDialog>
      )}
      <Section title="서버 추가">
        <AddForm servers={servers} isSaving={save.isPending} onAdd={add} />
      </Section>
    </>
  );
}

interface ServerTableProps {
  rows: McpServerRow[];
  isSaving: boolean;
  onRemove: (name: string) => void;
}

function ServerTable({ rows, isSaving, onRemove }: ServerTableProps) {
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

interface AddFormProps {
  servers: McpServers;
  isSaving: boolean;
  onAdd: (name: string, where: string, onAdded: () => void) => void;
}

function AddForm({ servers, isSaving, onAdd }: AddFormProps) {
  const [name, setName] = useState("");
  // 실행 명령이나 주소
  const [where, setWhere] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function clear() {
    setName("");
    setWhere("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nameProblem = checkMcpServerName(name, servers);
    setProblem(nameProblem);
    if (nameProblem === null) {
      onAdd(name, where, clear);
    }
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
      {problem !== null && (
        <p className={styles.problemRow} role="alert">
          {problem}
        </p>
      )}
    </form>
  );
}
