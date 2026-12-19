import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";

import type { McpServer, McpServers } from "@/api/setup";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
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
    <form className={`${styles.form} ${styles.mcpForm}`} onSubmit={submit} aria-label="MCP 서버 추가">
      <label className={styles.field}>
        이름
        <input
          required
          placeholder="예: github"
          aria-describedby="mcp-name-help"
          value={name}
          onChange={(event): void => setName(event.target.value)}
        />
      </label>
      <label className={styles.field}>
        실행 명령이나 주소
        <input
          required
          placeholder="예: npx -y @modelcontextprotocol/server-filesystem . 또는 https://…"
          aria-describedby="mcp-where-help"
          value={where}
          onChange={(event): void => setWhere(event.target.value)}
        />
      </label>
      <button type="submit" data-variant="primary" disabled={save.isPending}>{save.isPending ? "추가하는 중…" : "추가"}</button>
      <ul className={`${styles.formHelp} ${styles.fullRow}`}>
        <li id="mcp-name-help">이름은 영문, 숫자, -, _ 로 지어요. Claude 에게는 도구 이름 앞에 붙어 보여요.</li>
        <li id="mcp-where-help">
          https:// 로 시작하면 주소로, 아니면 컴퓨터에서 실행할 명령으로 넣어요. 명령은 띄어쓰기로 나눠 넘기니,
          띄어쓰기가 든 인자는 .mcp.json 을 직접 고쳐 주세요.
        </li>
      </ul>
      {problem === null ? null : <p className={`${styles.problem} ${styles.fullRow}`} role="alert">{problem}</p>}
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
    <>
      <Section
        title="등록된 서버"
        description={(
          <>
            MCP 서버는 Claude 에게 도구를 더해 주는 프로그램이에요. 예를 들어 GitHub, 파일, 브라우저를 다루는 도구를 쓸 수 있게 해요.
            여기 넣은 서버는 저장소 맨 위 <code className={styles.code}>.mcp.json</code> 에 저장되고, 일꾼, 테스터, 작업 공간이 묻지 않고 써요.
          </>
        )}
      >
        <p className={styles.warning} role="note">
          <strong>토큰은 직접 적지 마세요.</strong> 이 파일은 커밋돼 누구나 볼 수 있어요. 토큰 자리에는 <code>${"{이름}"}</code> 처럼 적고,
          실제 값은 Actions Secret <code>CLAUDE_MCP_ENV</code> 에 한 줄에 하나씩 <code>이름=값</code> 으로 적어 두세요.
        </p>
        {names.length === 0
          ? (
            <EmptyState
              title="아직 등록된 MCP 서버가 없어요."
              description="없어도 엔진은 잘 돌아요. 도구가 더 필요하면 아래 「서버 추가」에서 이름과 실행 명령을 넣어 주세요."
            />
          )
          : (
            <div className={tableStyles.scroll}>
              <table className={tableStyles.table}>
                <caption className="sr-only">.mcp.json 에 등록된 MCP 서버 {names.length}개</caption>
                <thead>
                  <tr>
                    <th scope="col">이름</th>
                    <th scope="col">실행 명령이나 주소</th>
                    <th scope="col"><span className="sr-only">동작</span></th>
                  </tr>
                </thead>
                <tbody>
                  {names.map((name: string) => (
                    <tr key={name}>
                      <td className={tableStyles.title}>{name}</td>
                      <td className={`${tableStyles.code} ${styles.serverWhere}`}>{whereOf(servers[name])}</td>
                      <td>
                        <div className={tableStyles.actions}>
                          <button
                            type="button"
                            data-variant="danger"
                            aria-label={`${name} 서버 빼기`}
                            disabled={save.isPending}
                            onClick={(): void => setRemoving(name)}
                          >
                            빼기
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        {save.isError ? <QueryErrorNotice error={save.error} /> : null}
      </Section>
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
            <p>.mcp.json 에서 이 서버를 지우고 기본 브랜치에 커밋해요. 그다음부터 일꾼, 테스터, 작업 공간이 이 서버의 도구를 쓰지 못해요.</p>
          </ConfirmDialog>
        )}
      <Section title="서버 추가" description="이름과 실행 명령(또는 주소)을 넣으면 .mcp.json 에 커밋해요.">
        <AddForm servers={servers} save={save} />
      </Section>
    </>
  );
}
