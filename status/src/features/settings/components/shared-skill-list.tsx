import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";

import type { TextFile } from "@/api/contents";
import type { SharedSkill, SkillChange } from "@/api/shared-skills";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useChangeSharedSkill } from "@/features/settings/hooks/use-change-shared-skill";
import { useGetSkillPulls } from "@/features/settings/hooks/use-get-skill-pulls";
import { useGetSkillText } from "@/features/settings/hooks/use-get-skill-text";
import { useGetSkillView } from "@/features/settings/hooks/use-get-skill-view";
import {
  checkNewSkillName, purposeTemplate, rolesUsing, SkillAction, skillTemplate,
} from "@/features/settings/utils/shared-skills";
import type { PullRequest } from "@/types/github";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/settings/settings.module.css";
import skillStyles from "@styles/features/settings/components/shared-skills.module.css";

interface ListProps {
  readonly repo: string;
  // 목록과 본문을 읽는 버전(고정한 버전이나 기본 브랜치)
  readonly readRef: string;
  // 고치기와 PR 은 기본 브랜치에서 시작한다
  readonly defaultBranch: string;
  readonly canWrite: boolean;
  readonly skills: readonly SharedSkill[];
  readonly values: Readonly<Record<string, string>>;
}

enum Mode {
  VIEW = "view",
  EDIT = "edit",
  CREATE = "create",
}

function PullLink({ save }: { save: UseMutationResult<string, Error, SkillChange> }): JSX.Element | null {
  if (save.isError) {
    return <QueryErrorNotice error={save.error} />;
  }
  if (save.isSuccess) {
    return <p role="status">PR 을 열었어요. <a href={save.data} target="_blank" rel="noreferrer">PR 보기</a></p>;
  }
  return null;
}

function Document({ repo, readRef, path, title }: { repo: string; readRef: string; path: string; title: string }): JSX.Element {
  const viewQuery: UseQueryResult<string, Error> = useGetSkillView(repo, readRef, path);
  if (viewQuery.isPending) {
    return <QueryLoading />;
  }
  if (viewQuery.isLoadingError) {
    return <QueryErrorNotice error={viewQuery.error} />;
  }
  return (
    <section>
      <h4>{title}</h4>
      {viewQuery.data === ""
        ? <p>{title} 이 없어요.</p>
        // GitHub 이 마크다운을 그리며 스크립트와 이벤트 속성을 걸러 낸 HTML 이다
        : <article className={skillStyles.markdown} dangerouslySetInnerHTML={{ __html: viewQuery.data }} />}
    </section>
  );
}

function Editor(props: { repo: string; defaultBranch: string; skill: SharedSkill; onClose: () => void }): JSX.Element {
  const path: string = `${props.skill.path}/SKILL.md`;
  const textQuery: UseQueryResult<TextFile | null, Error> = useGetSkillText(props.repo, props.defaultBranch, path);
  const save: UseMutationResult<string, Error, SkillChange> = useChangeSharedSkill();
  const [text, setText] = useState<string | null>(null);
  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isLoadingError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  const original: string = textQuery.data?.text ?? "";
  const current: string = text ?? original;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    save.mutate({
      repo: props.repo,
      action: SkillAction.UPDATE,
      group: props.skill.group,
      name: props.skill.name,
      files: [{ path: path, text: current }],
    });
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h3>{props.skill.name} 고치기</h3>
      <p className={styles.description}>{props.defaultBranch} 의 SKILL.md 를 고쳐 PR 로 올려요.</p>
      <textarea
        className={skillStyles.editor}
        aria-label="SKILL.md"
        value={current}
        onChange={(event): void => setText(event.target.value)}
      />
      <div className={styles.row}>
        <button type="button" onClick={props.onClose}>닫기</button>
        <button type="submit" data-variant="primary" disabled={current === original || save.isPending || save.isSuccess}>
          PR 올리기
        </button>
      </div>
      <PullLink save={save} />
    </form>
  );
}

function CreateForm(props: { repo: string; skills: readonly SharedSkill[]; onClose: () => void }): JSX.Element {
  const groups: string[] = [...new Set(props.skills.map((skill: SharedSkill) => skill.group))];
  const [group, setGroup] = useState<string>(groups[0] ?? "common");
  const [name, setName] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);
  const save: UseMutationResult<string, Error, SkillChange> = useChangeSharedSkill();

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const found: string | null = checkNewSkillName(name, props.skills.map((skill: SharedSkill) => skill.name));
    setProblem(found);
    if (found !== null) {
      return;
    }
    const folder: string = `skills/${group}/${name}`;
    save.mutate({
      repo: props.repo,
      action: SkillAction.CREATE,
      group: group,
      name: name,
      files: [
        { path: `${folder}/SKILL.md`, text: skillTemplate(name, description.trim()) },
        { path: `${folder}/PURPOSE.md`, text: purposeTemplate(name) },
      ],
    });
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h3>새 스킬</h3>
      <div className={styles.form}>
        <label className={styles.field}>
          그룹
          <select value={group} onChange={(event): void => setGroup(event.target.value)}>
            {(groups.length === 0 ? ["common"] : groups).map((found: string) => <option key={found} value={found}>{found}</option>)}
          </select>
        </label>
        <label className={styles.field}>
          이름
          <input required placeholder="commit-convention" value={name} onChange={(event): void => setName(event.target.value)} />
        </label>
      </div>
      <label className={styles.field}>
        설명
        <input
          required
          placeholder="언제 이 스킬을 쓰는지 한 줄로 적어요."
          value={description}
          onChange={(event): void => setDescription(event.target.value)}
        />
      </label>
      <span className={styles.description}>SKILL.md 와 PURPOSE.md 틀을 만들어 PR 로 올려요. 본문은 PR 을 머지하기 전에 채워요.</span>
      {problem === null ? null : <p role="alert">{problem}</p>}
      <div className={styles.row}>
        <button type="button" onClick={props.onClose}>닫기</button>
        <button type="submit" data-variant="primary" disabled={save.isPending || save.isSuccess}>PR 올리기</button>
      </div>
      <PullLink save={save} />
    </form>
  );
}

function DeleteButton(props: { repo: string; skill: SharedSkill; values: Readonly<Record<string, string>> }): JSX.Element {
  const save: UseMutationResult<string, Error, SkillChange> = useChangeSharedSkill();
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const roles: string[] = rolesUsing(props.values, props.skill.name);
  return (
    <>
      <button type="button" data-variant="danger" disabled={save.isPending || save.isSuccess} onClick={(): void => setIsDeleting(true)}>
        지우기
      </button>
      <PullLink save={save} />
      {isDeleting
        ? (
          <ConfirmDialog
            title={`${props.skill.name} 스킬을 지울까요?`}
            confirmLabel="지우기 PR 올리기"
            isPending={save.isPending}
            onClose={(): void => setIsDeleting(false)}
            onConfirm={(): void => save.mutate(
              { repo: props.repo, action: SkillAction.DELETE, group: props.skill.group, name: props.skill.name, files: [] },
              { onSettled: (): void => setIsDeleting(false) },
            )}
          >
            <p>{props.skill.path} 폴더의 파일을 지우는 PR 을 올려요. 머지하고 버전을 올리기 전까지는 그대로 써요.</p>
            {roles.length === 0
              ? null
              : <p className={styles.warn}>{roles.join(", ")}에게 늘 싣는 스킬이에요. 역할별 스킬에서도 빼 주세요.</p>}
          </ConfirmDialog>
        )
        : null}
    </>
  );
}

function SkillPulls({ repo }: { repo: string }): JSX.Element {
  const pullsQuery: UseQueryResult<readonly PullRequest[], Error> = useGetSkillPulls(repo);
  if (pullsQuery.isPending) {
    return <QueryLoading />;
  }
  if (pullsQuery.isLoadingError) {
    return <QueryErrorNotice error={pullsQuery.error} />;
  }
  if (pullsQuery.data.length === 0) {
    return <p>검토 중인 스킬 PR 이 없어요.</p>;
  }
  return (
    <ul>
      {pullsQuery.data.map((pull: PullRequest) => (
        <li key={pull.number}>
          <a href={pull.html_url} target="_blank" rel="noreferrer">#{pull.number} {pull.title}</a>
          {" "}<span className={styles.code}>{pull.head.ref}</span>
        </li>
      ))}
    </ul>
  );
}

/** 공유 스킬을 그룹별로 보여 주고, 만들기, 고치기, 지우기를 PR 로 올립니다. */
export function SharedSkillList(props: ListProps): JSX.Element {
  const [filter, setFilter] = useState<string>("");
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(Mode.VIEW);
  const keyword: string = filter.trim().toLowerCase();
  const shown: SharedSkill[] = props.skills.filter((skill: SharedSkill) =>
    keyword === "" || `${skill.group} ${skill.name} ${skill.description}`.toLowerCase().includes(keyword));
  const groups: string[] = [...new Set(shown.map((skill: SharedSkill) => skill.group))];
  const skill: SharedSkill | undefined = props.skills.find((found: SharedSkill) => found.path === selected);

  return (
    <>
      <div className={styles.row}>
        <input aria-label="스킬 찾기" placeholder="이름, 그룹, 설명으로 찾기" value={filter} onChange={(event): void => setFilter(event.target.value)} />
        <button type="button" disabled={!props.canWrite} onClick={(): void => setMode(Mode.CREATE)}>새 스킬</button>
      </div>
      {mode === Mode.CREATE ? <CreateForm repo={props.repo} skills={props.skills} onClose={(): void => setMode(Mode.VIEW)} /> : null}
      {shown.length === 0 ? <p>{props.skills.length === 0 ? "이 버전에 공유 스킬이 없어요." : "찾는 스킬이 없어요."}</p> : null}
      {groups.map((group: string) => (
        <section key={group}>
          <h4 className={skillStyles.group}>{group}</h4>
          <div className={tableStyles.scroll}>
            <table className={tableStyles.table}>
              <tbody>
                {shown.filter((found: SharedSkill) => found.group === group).map((found: SharedSkill) => (
                  <tr key={found.path} className={found.path === selected ? skillStyles.selected : undefined}>
                    <td>
                      <button
                        type="button"
                        aria-pressed={found.path === selected}
                        onClick={(): void => {
                          setSelected(found.path === selected ? null : found.path);
                          setMode(Mode.VIEW);
                        }}
                      >
                        {found.name}
                      </button>
                    </td>
                    <td className={styles.description}>{found.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      {skill === undefined
        ? null
        : (
          <section className={styles.card} key={skill.path}>
            <h3>{skill.name}</h3>
            <div className={styles.row}>
              <button type="button" disabled={!props.canWrite} onClick={(): void => setMode(Mode.EDIT)}>고치기</button>
              {props.canWrite ? <DeleteButton repo={props.repo} skill={skill} values={props.values} /> : null}
            </div>
            {mode === Mode.EDIT
              ? <Editor repo={props.repo} defaultBranch={props.defaultBranch} skill={skill} onClose={(): void => setMode(Mode.VIEW)} />
              : (
                <>
                  <Document repo={props.repo} readRef={props.readRef} path={`${skill.path}/SKILL.md`} title="SKILL.md" />
                  <Document repo={props.repo} readRef={props.readRef} path={`${skill.path}/PURPOSE.md`} title="PURPOSE.md" />
                </>
              )}
          </section>
        )}
      <h3>검토 중인 스킬 PR</h3>
      <SkillPulls repo={props.repo} />
    </>
  );
}
