import { InputError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { getTextFile, getContentsPath, saveTextFile, type TextFile } from "@/lib/github/contents";
import { getHeadSha, getTreeFiles, makeRepositoryUrl, type TreeFile } from "@/features/skills/api/shared-skills";
import { findSkillEntries, isGroupName, isLoadedSkillName, isSkillName, isSkillPathPart, makeSkillBranchName } from "@/features/skills/utils/shared-skills";
import type { SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";
import { SkillAction } from "@/features/skills/types/skill-action";
import type { SkillChange } from "@/features/skills/types/skill-change";
import type { SkillChangeFile } from "@/features/skills/types/skill-change-file";
import type { PullRequest } from "@/types/github/pull-request";
import type { Repository } from "@/types/github/repository";

// 폴더를 벗어나는 / 가 없고 . 으로 시작하지 않는 이름. 예: SKILL.md
const FILE_NAME_PATTERN: RegExp = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

const ACTION_LABELS: Record<SkillAction, string> = {
  [SkillAction.CREATE]: "만들기",
  [SkillAction.UPDATE]: "고치기",
  [SkillAction.DELETE]: "지우기",
};

export async function openSkillPull(change: SkillChange): Promise<string> {
  checkSkillName(change);
  const url: string = makeRepositoryUrl(change.repo);
  const repository: Repository = await api.get<Repository>(url);
  const folder: string = `skills/${change.group}/${change.name}/`;
  checkFilePaths(change.files, folder);

  const baseBranch: string = repository.default_branch;
  const baseSha: string = await getBaseSha(url, baseBranch);
  const baseFiles: TreeFile[] = await getTreeFiles(url, baseSha);
  const oldFiles: TreeFile[] = baseFiles.filter((file: TreeFile): boolean => file.path.startsWith(folder));
  if (change.action === SkillAction.CREATE) {
    checkNameIsFree(change.name, baseFiles);
  }
  if (change.action === SkillAction.UPDATE) {
    checkFilesAreUnchanged(change.files, oldFiles);
  }
  if (change.action === SkillAction.DELETE && oldFiles.length === 0) {
    throw new InputError(`기본 브랜치에 ${folder} 가 없어 지울 파일이 없어요.`);
  }

  const branch: string = makeSkillBranchName(change.action, change.name, new Date());
  await api.post(`${url}/git/refs`, { ref: `refs/heads/${branch}`, sha: baseSha });
  const changedPaths: string[] = await commitFiles(change, oldFiles, url, branch);
  return createPull(change, changedPaths, url, branch, baseBranch);
}

async function getBaseSha(url: string, baseBranch: string): Promise<string> {
  const baseSha: string = await getHeadSha(url, baseBranch);
  if (baseSha === "") {
    throw new InputError(`스킬 저장소의 기본 브랜치 ${baseBranch} 에 커밋이 없어 PR 을 열 수 없어요.`);
  }
  return baseSha;
}

async function commitFiles(change: SkillChange, oldFiles: readonly TreeFile[], url: string, branch: string): Promise<string[]> {
  const message: string = `docs:${change.name} 스킬 ${ACTION_LABELS[change.action]}`;
  if (change.action === SkillAction.DELETE) {
    await deleteFiles(oldFiles, url, branch, message);
    return oldFiles.map((file: TreeFile): string => file.path);
  }
  await saveFiles(change.files, url, branch, message);
  return change.files.map((file: SkillChangeFile): string => file.path);
}

async function createPull(change: SkillChange, changedPaths: readonly string[], url: string, branch: string, baseBranch: string): Promise<string> {
  const label: string = ACTION_LABELS[change.action];
  const fileLines: string[] = changedPaths.map((path: string): string => `- ${label}: \`${path}\``);
  const pull: PullRequest = await api.post<PullRequest>(`${url}/pulls`, {
    title: `스킬 ${change.name} ${label}`,
    head: branch,
    base: baseBranch,
    body: `대시보드에서 ${change.group} 그룹의 ${change.name} 스킬을 바꿔요.\n\n${fileLines.join("\n")}\n`,
  });
  return pull.html_url;
}

function checkSkillName({ action, group, name }: SkillChange): void {
  const isGoodNewName: boolean = isGroupName(group) && isSkillName(name);
  const isGoodOldName: boolean = isSkillPathPart(group) && isLoadedSkillName(name);
  const isGoodName: boolean = action === SkillAction.CREATE ? isGoodNewName : isGoodOldName;
  if (!isGoodName) {
    throw new InputError(`스킬 그룹이나 이름이 잘못됐어요: ${group}/${name}`);
  }
}

function checkFilePaths(files: readonly SkillChangeFile[], folder: string): void {
  for (const file of files) {
    const fileName: string = file.path.slice(folder.length);
    const isInFolder: boolean = file.path.startsWith(folder) && FILE_NAME_PATTERN.test(fileName);
    if (!isInFolder) {
      throw new InputError(`스킬 폴더 밖의 파일이에요: ${file.path}`);
    }
  }
}

function checkFilesAreUnchanged(files: readonly SkillChangeFile[], oldFiles: readonly TreeFile[]): void {
  for (const file of files) {
    const oldFile: TreeFile | undefined = oldFiles.find((found: TreeFile): boolean => found.path === file.path);
    if (oldFile?.sha !== file.sha) {
      throw new InputError(`고치는 사이 기본 브랜치의 ${file.path} 가 바뀌거나 지워졌어요. 쓴 글을 복사해 두고, 새로고침한 뒤 다시 고쳐 주세요.`);
    }
  }
}

function checkNameIsFree(name: string, baseFiles: readonly TreeFile[]): void {
  const entries: SharedSkillEntry[] = findSkillEntries(baseFiles.map((file: TreeFile): string => file.path));
  const same: SharedSkillEntry | undefined = entries.find((entry: SharedSkillEntry): boolean => entry.name === name);
  if (same !== undefined) {
    throw new InputError(`기본 브랜치의 ${same.path} 에 같은 이름의 스킬이 있어요. 그룹이 달라도 이름은 겹치면 안 돼요.`);
  }
}

async function deleteFiles(files: readonly TreeFile[], url: string, branch: string, message: string): Promise<void> {
  for (const file of files) {
    await api.delete(getContentsPath(file.path, null, url), { message, sha: file.sha, branch });
  }
}

async function saveFiles(files: readonly SkillChangeFile[], url: string, branch: string, message: string): Promise<void> {
  for (const file of files) {
    // 있는 파일을 덮어쓰려면 GitHub 에 지금 파일의 sha 를 함께 보내야 한다
    const oldFile: TextFile | null = await getTextFile(file.path, branch, url);
    await saveTextFile({
      path: file.path,
      text: file.text,
      sha: oldFile === null ? null : oldFile.sha,
      message,
      branch,
      repositoryApiUrl: url,
    });
  }
}
