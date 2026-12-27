// 스킬을 만들거나 고치거나 지우는 PR 을 연다. 기본 브랜치에는 바로 쓰지 않는다
import { InputError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { fetchTextFile, getContentsPath, saveTextFile } from "@/lib/github/contents";
import {
  fetchHeadSha,
  fetchTreeFiles,
  makeRepositoryUrl,
  type TreeFile,
} from "@/features/skills/api/shared-skills";
import {
  findSkillEntries,
  isGroupName,
  isLoadedSkillName,
  isSkillName,
  isSkillPathPart,
  makeSkillBranchName,
} from "@/features/skills/utils/shared-skills";
import { SkillAction, type SkillChange } from "@/features/skills/types";
import type { PullRequest, Repository } from "@/types/github";

// 폴더를 벗어나는 / 가 없고 . 으로 시작하지 않는 이름. 예: SKILL.md
const FILE_NAME_PATTERN = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

const ACTION_LABELS: Record<SkillAction, string> = {
  [SkillAction.CREATE]: "만들기",
  [SkillAction.UPDATE]: "고치기",
  [SkillAction.DELETE]: "지우기",
};

// 연 PR 의 주소를 돌려준다
export async function saveSkillChange(change: SkillChange): Promise<string> {
  checkSkillName(change);
  const url = makeRepositoryUrl(change.repo);
  const repository = await api.get<Repository>(url);
  const folder = `skills/${change.group}/${change.name}/`;
  checkFilePaths(change.files, folder);

  const baseBranch = repository.default_branch;
  const baseSha = await fetchHeadSha(url, baseBranch);
  if (baseSha === "") {
    throw new InputError(
      `스킬 저장소의 기본 브랜치 ${baseBranch} 에 커밋이 없어 PR 을 열 수 없어요.`,
    );
  }
  const baseFiles = await fetchTreeFiles(url, baseSha);
  if (change.action === SkillAction.CREATE) {
    checkNameIsFree(change.name, baseFiles);
  }
  const oldFiles = baseFiles.filter((file) => file.path.startsWith(folder));
  const isDelete = change.action === SkillAction.DELETE;
  if (isDelete && oldFiles.length === 0) {
    throw new InputError(`기본 브랜치에 ${folder} 가 없어 지울 파일이 없어요.`);
  }

  const label = ACTION_LABELS[change.action];
  const branch = makeSkillBranchName(change.action, change.name, new Date());
  await api.post(`${url}/git/refs`, { ref: `refs/heads/${branch}`, sha: baseSha });
  const message = `docs:${change.name} 스킬 ${label}`;
  if (isDelete) {
    await deleteFiles(oldFiles, url, branch, message);
  } else {
    await saveFiles(change.files, url, branch, message);
  }

  const changedFiles = isDelete ? oldFiles : change.files;
  const fileLines = changedFiles.map((file) => `- ${label}: \`${file.path}\``);
  const pull = await api.post<PullRequest>(`${url}/pulls`, {
    title: `스킬 ${change.name} ${label}`,
    head: branch,
    base: baseBranch,
    body: `대시보드에서 ${change.group} 그룹의 ${change.name} 스킬을 바꿔요.\n\n${fileLines.join("\n")}\n`,
  });
  return pull.html_url;
}

// 새로 짓는 이름은 엄하게 보고, 이미 있는 스킬은 엔진이 싣는 이름이면 받는다
function checkSkillName({ action, group, name }: SkillChange) {
  const isGoodNewName = isGroupName(group) && isSkillName(name);
  const isGoodOldName = isSkillPathPart(group) && isLoadedSkillName(name);
  const isGoodName = action === SkillAction.CREATE ? isGoodNewName : isGoodOldName;
  if (!isGoodName) {
    throw new InputError(`스킬 그룹이나 이름이 잘못됐어요: ${group}/${name}`);
  }
}

function checkFilePaths(files: SkillChange["files"], folder: string) {
  for (const file of files) {
    const fileName = file.path.slice(folder.length);
    const isInFolder = file.path.startsWith(folder) && FILE_NAME_PATTERN.test(fileName);
    if (!isInFolder) {
      throw new InputError(`스킬 폴더 밖의 파일이에요: ${file.path}`);
    }
  }
}

function checkNameIsFree(name: string, baseFiles: TreeFile[]) {
  const entries = findSkillEntries(baseFiles.map((file) => file.path));
  const same = entries.find((entry) => entry.name === name);
  if (same !== undefined) {
    throw new InputError(
      `기본 브랜치의 ${same.path} 에 같은 이름의 스킬이 있어요. 그룹이 달라도 이름은 겹치면 안 돼요.`,
    );
  }
}

async function deleteFiles(files: TreeFile[], url: string, branch: string, message: string) {
  for (const file of files) {
    await api.delete(getContentsPath(file.path, null, url), { message, sha: file.sha, branch });
  }
}

async function saveFiles(
  files: SkillChange["files"],
  url: string,
  branch: string,
  message: string,
) {
  for (const file of files) {
    // 있는 파일을 덮어쓰려면 GitHub 에 지금 파일의 sha 를 함께 보내야 한다
    const oldFile = await fetchTextFile(file.path, branch, url);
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
