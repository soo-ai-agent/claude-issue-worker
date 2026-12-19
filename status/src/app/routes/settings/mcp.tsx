import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";

import type { McpServer, McpServers } from "@/api/setup";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useChangeMcpServers } from "@/features/settings/hooks/use-change-mcp-servers";
import { useGetMcpServers } from "@/features/settings/hooks/use-get-mcp-servers";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/settings/settings.module.css";

// mcp__<이름> 으로 도구 이름이 되므로 영문, 숫자, -, _ 만 쓴다
const NAME_PATTERN: RegExp = /^[A-Za-z0-9_-]+$/;

function whereOf(server: McpServer): string {
  if (server.url !== undefined) {
    return server.url;
  }
  return [server.command ?? "", ...(server.args ?? [])].join(" ");
}

function AddForm({ servers, save }: { servers: McpServers; save: UseMutationResult<void, Error, McpServers> }): JSX.Element {
  const [name, setName] = useState<string>("");
  const [where, setWhere] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed: string = where.trim();
    if (!NAME_PATTERN.test(name)) {
      setProblem("이름은 영문, 숫자, -, _ 로 지어 주세요.");
      return;
    }
    if (servers[name] !== undefined) {
      setProblem("이미 있는 이름이에요. 바꾸려면 먼저 빼 주세요.");
      return;
    }
    setProblem(null);
    const server: McpServer = /^https?:\/\//.test(trimmed)
      ? { type: "http", url: trimmed }
      : { command: trimmed.split(/\s+/)[0], args: trimmed.split(/\s+/).slice(1) };
    save.mutate({ ...servers, [name]: server }, {
      onSuccess: (): void => {
        setName("");
        setWhere("");
      },
    });
  }

  return (
    <form className={`${styles.card} ${styles.form} ${styles.mcpForm}`} onSubmit={submit}>
      <label className={styles.field}>
        이름
        <input required placeholder="github" value={name} onChange={(event): void => setName(event.target.value)} />
      </label>
      <label className={styles.field}>
        명령이나 주소
        <input
          required
          placeholder="npx -y @modelcontextprotocol/server-filesystem . 또는 https://…"
          value={where}
          onChange={(event): void => setWhere(event.target.value)}
        />
      </label>
      <button type="submit" data-variant="primary" disabled={save.isPending}>추가</button>
      <span className={`${styles.description} ${styles.fullRow}`}>
        명령은 띄어쓰기로 나눠 인자로 넘겨요. 따옴표는 풀지 않으니, 띄어쓰기가 든 인자는 .mcp.json 을 직접 고쳐요.
      </span>
      {problem === null ? null : <p className={styles.fullRow} role="alert">{problem}</p>}
    </form>
  );
}

export function SettingsMcpRoute(): JSX.Element {
  const serversQuery: UseQueryResult<McpServers, Error> = useGetMcpServers();
  const save: UseMutationResult<void, Error, McpServers> = useChangeMcpServers();
  const [removing, setRemoving] = useState<string | null>(null);
  if (serversQuery.isPending) {
    return <QueryLoading />;
  }
  if (serversQuery.isLoadingError) {
    return <QueryErrorNotice error={serversQuery.error} />;
  }
  const servers: McpServers = serversQuery.data;
  const names: string[] = Object.keys(servers);

  function remove(name: string): void {
    save.mutate(Object.fromEntries(Object.entries(servers).filter(([found]: [string, McpServer]) => found !== name)), {
      onSettled: (): void => setRemoving(null),
    });
  }

  return (
    <div className={styles.section}>
      <p>
        저장소 맨 위 <code className={styles.code}>.mcp.json</code> 의 서버예요. 일꾼, 테스터, 작업 공간이 이 서버의 도구를 묻지 않고 써요.
      </p>
      <p className={styles.callout}>
        이 파일은 커밋되니 토큰은 <code>${"{이름}"}</code> 으로 적고, 값은 Actions Secret <code>CLAUDE_MCP_ENV</code> 에 한 줄에
        {" "}<code>이름=값</code> 으로 적어 두세요.
      </p>
      {names.length === 0
        ? <p>아직 MCP 서버가 없어요.</p>
        : (
          <div className={tableStyles.scroll}>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th scope="col">이름</th>
                  <th scope="col">명령이나 주소</th>
                  <th scope="col"><span className="sr-only">동작</span></th>
                </tr>
              </thead>
              <tbody>
                {names.map((name: string) => (
                  <tr key={name}>
                    <td className={styles.serverName}>{name}</td>
                    <td className={styles.serverWhere}>{whereOf(servers[name])}</td>
                    <td>
                      <div className={tableStyles.actions}>
                        <button type="button" data-variant="danger" disabled={save.isPending} onClick={(): void => setRemoving(name)}>빼기</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      {save.isError ? <QueryErrorNotice error={save.error} /> : null}
      {removing === null
        ? null
        : (
          <ConfirmDialog
            title={`${removing} 서버를 뺄까요?`}
            confirmLabel="빼기"
            isPending={save.isPending}
            onConfirm={(): void => remove(removing)}
            onClose={(): void => setRemoving(null)}
          >
            <p>.mcp.json 에서 이 서버를 지우고 기본 브랜치에 커밋해요. 일꾼, 테스터, 작업 공간이 더는 이 서버를 쓰지 못해요.</p>
          </ConfirmDialog>
        )}
      <h3>서버 추가</h3>
      <AddForm servers={servers} save={save} />
    </div>
  );
}
