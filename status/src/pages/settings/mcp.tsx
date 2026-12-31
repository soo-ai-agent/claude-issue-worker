import { useMutation, useQueryClient, type QueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, useState, type ChangeEvent, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import tableStyles from "@/components/ui/data-table.module.css";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { REPOSITORY } from "@/config/dashboard";
import styles from "@/features/settings/components/settings.module.css";
import { addMcpServer, checkMcpServerName, makeMcpServerRows, type McpServerRow, removeMcpServer } from "@/features/settings/utils/mcp-server";
import { InputError } from "@/lib/api-error";
import { type McpServers, mcpServersOptions, saveMcpServers } from "@/lib/github/setup";
import baseStyles from "@/components/ui/base.module.css";
import { useGetMcpServers } from "@/hooks/use-get-mcp-servers";

const SECRETS_URL: string = `https://github.com/${REPOSITORY}/settings/secrets/actions`;

export function SettingsMcpRoute(): JSX.Element {
  const serversQuery: UseQueryResult<McpServers, Error> = useGetMcpServers();
  if (serversQuery.isPending) {
    return <QueryLoading />;
  }
  if (serversQuery.isLoadingError) {
    return <QueryErrorNotice error={serversQuery.error} />;
  }
  return <McpSettings servers={serversQuery.data} />;
}

function McpSettings({ servers }: { servers: McpServers }): JSX.Element {
  const queryClient: QueryClient = useQueryClient();
  const [removingName, setRemovingName] = useState<string>();
  const save: UseMutationResult<void, Error, (servers: McpServers) => McpServers, unknown> = useMutation({
    mutationFn: saveMcpServers,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: mcpServersOptions().queryKey }),
  });
  const rows: McpServerRow[] = makeMcpServerRows(servers);

  function closeConfirm(): void {
    setRemovingName(undefined);
  }

  function add(name: string, where: string, onAdded: () => void): void {
    save.mutate(
      (latestServers: McpServers): McpServers => {
        const problem: string | null = checkMcpServerName(name, latestServers);
        if (problem !== null) {
          throw new InputError(problem);
        }
        return addMcpServer(latestServers, name, where);
      },
      { onSuccess: onAdded },
    );
  }

  function remove(name: string): void {
    save.mutate((latestServers: McpServers): McpServers => removeMcpServer(latestServers, name), {
      onSettled: closeConfirm,
    });
  }

  return (
    <>
      <Section title="등록된 서버" description="Claude 에게 도구를 더해 주는 프로그램이에요. 일꾼과 테스터가 묻지 않고 써요.">
        <p className={styles.warning} role="note">
          <strong>토큰은 직접 적지 마세요.</strong> 서버 목록은 커밋돼 누구나 볼 수 있어요. 토큰 자리에는 <code>${"{이름}"}</code> 처럼 적고, 실제 값은 Actions Secret <code>CLAUDE_MCP_ENV</code> 에 한
          줄에 하나씩 <code>이름=값</code> 으로 적어 두세요.{" "}
          <a href={SECRETS_URL} target="_blank" rel="noopener noreferrer">
            GitHub 에서 Secret 넣기<span className={baseStyles.srOnly}> (새 탭)</span>
          </a>
        </p>
        {/* 빈 상태 칸은 뒤에 형제가 있으면 아래를 띄워서 따로 감싼다 */}
        <div>
          {rows.length === 0 ? (
            <EmptyState title="아직 등록된 MCP 서버가 없어요." description="없어도 엔진은 잘 돌아요." />
          ) : (
            <ServerTable rows={rows} isSaving={save.isPending} onRemove={setRemovingName} />
          )}
        </div>
        {/* 알림 자리가 미리 있어야 화면 낭독기가 바뀐 글을 읽는다 */}
        <p role="status" className={styles.done}>
          {save.isSuccess && "기본 브랜치의 .mcp.json 에 커밋했어요. 테스터는 다음 실행부터, 일꾼은 작업 브랜치에 이 커밋이 들어온 뒤부터 바뀐 목록을 읽어요."}
        </p>
        {save.isError ? <QueryErrorNotice error={save.error} /> : <></>}
      </Section>
      {removingName !== undefined ? (
        <ConfirmDialog title={`${removingName} 서버를 뺄까요?`} confirmLabel="빼기" isPending={save.isPending} onConfirm={(): void => remove(removingName)} onClose={closeConfirm}>
          <p>.mcp.json 에서 이 서버를 지우고 기본 브랜치에 커밋해요. 테스터는 다음 실행부터, 일꾼은 작업 브랜치에 이 커밋이 들어온 뒤부터 이 서버의 도구를 쓰지 못해요.</p>
        </ConfirmDialog>
      ) : (
        <></>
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

function ServerTable({ rows, isSaving, onRemove }: ServerTableProps): JSX.Element {
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table}>
        <caption className={baseStyles.srOnly}>.mcp.json 에 등록된 MCP 서버 {rows.length}개</caption>
        <thead>
          <tr>
            <th scope="col">이름</th>
            <th scope="col">실행 명령이나 주소</th>
            <th scope="col">
              <span className={baseStyles.srOnly}>동작</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(
            (row: McpServerRow): JSX.Element => (
              <tr key={row.name}>
                <td className={tableStyles.title}>{row.name}</td>
                <td className={`${tableStyles.code} ${styles.serverWhere}`}>{row.where}</td>
                <td>
                  <div className={tableStyles.actions}>
                    <Button data-variant="danger" aria-label={`${row.name} 서버 빼기`} disabled={isSaving} onClick={(): void => onRemove(row.name)}>
                      빼기
                    </Button>
                  </div>
                </td>
              </tr>
            ),
          )}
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

function AddForm({ servers, isSaving, onAdd }: AddFormProps): JSX.Element {
  const [name, setName] = useState<string>("");
  const [where, setWhere] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);

  // 저장하는 사이에 적은 다음 서버는 남긴다
  function clearAdded(): void {
    setName((now: string): string => (now === name ? "" : now));
    setWhere((now: string): string => (now === where ? "" : now));
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const nameProblem: string | null = checkMcpServerName(name, servers);
    setProblem(nameProblem);
    if (nameProblem === null) {
      onAdd(name, where, clearAdded);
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
          onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setName(event.target.value)}
        />
      </label>
      <label className={styles.field}>
        실행 명령이나 주소
        <input
          required
          placeholder="예: npx -y @modelcontextprotocol/server-filesystem . 또는 https://…"
          aria-describedby="mcp-where-help"
          value={where}
          onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setWhere(event.target.value)}
        />
      </label>
      <Button type="submit" data-variant="primary" disabled={isSaving}>
        {isSaving ? "추가하는 중…" : "추가"}
      </Button>
      <ul className={styles.formHelpRow}>
        <li id="mcp-name-help">이름은 영문, 숫자, -, _ 만 써요.</li>
        <li id="mcp-where-help">https:// 로 시작하면 주소, 아니면 실행할 명령이에요. 띄어쓰기가 든 인자는 .mcp.json 을 직접 고쳐 주세요.</li>
      </ul>
      {problem !== null ? (
        <p className={styles.problemRow} role="alert">
          {problem}
        </p>
      ) : (
        <></>
      )}
    </form>
  );
}
