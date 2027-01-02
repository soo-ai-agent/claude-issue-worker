import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useMemo, useState, type ChangeEvent, type JSX } from "react";
import { useSearchParams, type SetURLSearchParams } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ENGINE_REPOSITORY_URL } from "@/config/dashboard";
import { BRAIN_FOLDER } from "@/config/engine";
import { getBrainFolder } from "@/features/brain/api/brain";
import { BrainGraphView } from "@/features/brain/components/brain-graph";
import { NoteView, SkillView } from "@/features/brain/components/note-view";
import { buildGraph } from "@/features/brain/utils/graph";
import { getNoteName } from "@/features/brain/utils/note";
import { makeSkillGroups } from "@/features/brain/utils/skill-notes";
import { FileTreeView } from "@/features/editor/components/files/file-tree-view";
import { buildTree, type TreeNode } from "@/features/editor/utils/file-tree";
import { useAllSkills, type AllSkills } from "@/features/skills/hooks/use-all-skills";
import type { SkillRow } from "@/features/skills/types";
import styles from "@/features/brain/components/brain-vault.module.css";
import type { BrainFolder, BrainGraph, BrainNote, BrainSkill, BrainSkillGroup, GraphNode } from "@/features/brain/types";

export function BrainRoute(): JSX.Element {
  const folderQuery: UseQueryResult<BrainFolder, Error> = useQuery({ queryKey: ["brain-vault"], queryFn: getBrainFolder });
  const { skills, isPending, error, unreadableRepo }: AllSkills = useAllSkills(true);
  if (folderQuery.isPending || isPending) {
    return <QueryLoading />;
  }
  if (folderQuery.isLoadingError) {
    return <QueryErrorNotice error={folderQuery.error} />;
  }
  const folder: BrainFolder = folderQuery.data;
  return (
    <section>
      <PageHeader title="브레인" description="일꾼이 남긴 작업 기록과 설계 결정 노트, 그리고 일할 때 따르는 에이전트 스킬이에요. 서로 어떻게 이어지는지 봐요." />
      {error !== null ? <QueryErrorNotice error={error} /> : <></>}
      {unreadableRepo !== "" ? (
        <p className={styles.warn}>
          <strong>주의</strong>
          {unreadableRepo} 저장소를 읽지 못해 공유 스킬은 빠졌어요.
        </p>
      ) : (
        <></>
      )}
      {folder.notePaths.length === 0 ? <NoNotes branch={folder.branch} /> : <></>}
      {folder.notePaths.length + skills.length > 0 ? <Notes folder={folder} skills={skills} /> : <></>}
    </section>
  );
}

function NoNotes({ branch }: { branch: string }): JSX.Element {
  return (
    <EmptyState
      title={`아직 ${branch} 브랜치에 ${BRAIN_FOLDER}/ 노트가 없어요.`}
      description={
        <>
          엔진의 <code>work/template/brain</code> 폴더를 작업 저장소 맨 위에 복사하면 시작할 수 있어요. 복사해 두면 일꾼이 작업 기록을 여기에 남겨요.
        </>
      }
      action={
        <a className="button" href={`${ENGINE_REPOSITORY_URL}/tree/main/work/template/brain`} target="_blank" rel="noreferrer">
          복사할 폴더 보기(새 탭)
        </a>
      }
    />
  );
}

interface BrainContents {
  skillGroups: BrainSkillGroup[];
  brainSkills: BrainSkill[];
  notes: BrainNote[];
  graph: BrainGraph;
}

function makeContents(folderNotes: readonly BrainNote[], skills: readonly SkillRow[]): BrainContents {
  const skillGroups: BrainSkillGroup[] = makeSkillGroups(skills);
  const brainSkills: BrainSkill[] = skillGroups.flatMap((group: BrainSkillGroup): BrainSkill[] => [group, ...group.skills]);
  const notes: BrainNote[] = [...folderNotes, ...brainSkills.map((skill: BrainSkill): BrainNote => skill.note)];
  return { skillGroups, brainSkills, notes, graph: buildGraph(notes) };
}

function Notes({ folder, skills }: { folder: BrainFolder; skills: SkillRow[] }): JSX.Element {
  const [searchParams, setSearchParams]: [URLSearchParams, SetURLSearchParams] = useSearchParams();
  const openPath: string = searchParams.get("note") ?? "";
  const { skillGroups, brainSkills, notes, graph }: BrainContents = useMemo((): BrainContents => makeContents(folder.notes, skills), [folder.notes, skills]);
  const ghostCount: number = graph.nodes.filter((node: GraphNode): boolean => node.isGhost).length;

  function openNote(path: string): void {
    setSearchParams({ note: path });
  }

  function closeNote(): void {
    setSearchParams({});
  }

  return (
    <>
      <p className={styles.summary}>
        노트 <span className="data">{folder.notePaths.length}</span>개 · 에이전트 스킬 <span className="data">{skills.length}</span>개 · 링크 <span className="data">{graph.edges.length}</span>개
        {ghostCount > 0 ? (
          <>
            {" "}
            · 아직 없는 노트 <span className="data">{ghostCount}</span>개
          </>
        ) : (
          <></>
        )}
      </p>
      {folder.notePaths.length > folder.notes.length ? (
        <p className={styles.warn}>
          <strong>주의</strong>노트가 {folder.notePaths.length}개라 앞의 {folder.notes.length}개만 읽어 그래프와 가리키는 노트에 넣었어요.
        </p>
      ) : (
        <></>
      )}
      <div className={styles.columns}>
        <NoteList folder={folder} skillGroups={skillGroups} openPath={openPath} onOpen={openNote} />
        <div className={styles.main}>
          {openPath === "" ? (
            <BrainGraphView graph={graph} onOpen={openNote} />
          ) : (
            <OpenNote folder={folder} notes={notes} skills={brainSkills} path={openPath} backlinks={graph.backlinks.get(openPath) ?? []} onOpen={openNote} onClose={closeNote} />
          )}
        </div>
      </div>
    </>
  );
}

interface NoteListProps {
  folder: BrainFolder;
  skillGroups: BrainSkillGroup[];
  openPath: string;
  onOpen: (path: string) => void;
}

function NoteList({ folder, skillGroups, openPath, onOpen }: NoteListProps): JSX.Element {
  const [search, setSearch] = useState<string>("");
  const keyword: string = search.trim().toLowerCase();
  const skillPaths: string[] = skillGroups.flatMap((group: BrainSkillGroup): string[] => group.skills.map((skill: BrainSkill): string => skill.note.path));
  const foundPaths: string[] = [...folder.notePaths, ...skillPaths].filter((path: string): boolean => getNoteName(path).toLowerCase().includes(keyword));

  return (
    <nav className={styles.side} aria-label="노트와 스킬">
      <input
        type="search"
        aria-label="노트나 스킬 이름 찾기"
        placeholder="노트나 스킬 이름 찾기"
        value={search}
        onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setSearch(event.target.value)}
      />
      {keyword === "" ? (
        <FileTreeView nodes={[...buildTree(folder.entries, BRAIN_FOLDER), ...skillGroups.map(makeSkillFolder)]} selectedPath={openPath} onSelect={onOpen} />
      ) : (
        <ul className={styles.found}>
          {foundPaths.length === 0 ? (
            <li>
              <EmptyState compact title="맞는 노트나 스킬이 없어요." description="다른 낱말로 찾아보세요." />
            </li>
          ) : (
            <></>
          )}
          {foundPaths.map(
            (path: string): JSX.Element => (
              <li key={path}>
                <Button className={styles.foundItem} aria-current={path === openPath ? "true" : undefined} onClick={(): void => onOpen(path)}>
                  {getNoteName(path)}
                  <span className={styles.foundPath}>{path.replace(`${BRAIN_FOLDER}/`, "")}</span>
                </Button>
              </li>
            ),
          )}
        </ul>
      )}
    </nav>
  );
}

function makeSkillFolder(group: BrainSkillGroup): TreeNode {
  const children: TreeNode[] = group.skills.map(({ note }: BrainSkill): TreeNode => ({ name: note.name, path: note.path, isFolder: false, children: [] }));
  return { name: group.note.name, path: group.location, isFolder: true, children };
}

interface OpenNoteProps {
  folder: BrainFolder;
  notes: BrainNote[];
  skills: BrainSkill[];
  path: string;
  backlinks: string[];
  onOpen: (path: string) => void;
  onClose: () => void;
}

function OpenNote(props: OpenNoteProps): JSX.Element {
  return (
    <>
      <div className={styles.toolbar}>
        <Button onClick={props.onClose}>
          <span aria-hidden="true">← </span>그래프 보기
        </Button>
      </div>
      <NoteOrSkill {...props} />
    </>
  );
}

function NoteOrSkill({ folder, notes, skills, path, backlinks, onOpen, onClose }: OpenNoteProps): JSX.Element {
  // 주소에 아무 경로나 적어 brain/ 밖의 파일을 읽지 못하게, 목록에 있는 노트와 스킬만 연다
  if (folder.notePaths.includes(path)) {
    return <NoteView key={path} branch={folder.branch} path={path} notes={notes} backlinks={backlinks} onOpen={onOpen} />;
  }
  const skill: BrainSkill | undefined = skills.find((item: BrainSkill): boolean => item.note.path === path);
  if (skill !== undefined) {
    return <SkillView key={path} skill={skill} backlinks={backlinks} onOpen={onOpen} />;
  }
  return <EmptyState title="노트를 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요." action={<Button onClick={onClose}>그래프 보기</Button>} />;
}
