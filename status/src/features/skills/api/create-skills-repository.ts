import { api, GITHUB_API } from "@/lib/api-client";
import { NO_FILE, getTextFile, saveTextFile, type TextFile } from "@/lib/github/contents";
import { makeRepositoryUrl } from "@/features/skills/api/shared-skills";
import { makePurposeTemplate, makeSkillTemplate } from "@/features/skills/utils/shared-skills";

const README: string = `# 공유 스킬

여러 작업 저장소가 함께 쓰는 Claude 스킬 저장소예요.

\`\`\`text
skills/
  <그룹>/<이름>/SKILL.md    에이전트가 읽는 스킬. 머리말에 name 과 description 을 적어요
  <그룹>/<이름>/PURPOSE.md  이 스킬을 왜 두는지, 어디서 왔는지
\`\`\`

- 스킬 이름은 그룹이 달라도 저장소 전체에서 겹치지 않게 지어요.
- 작업 저장소의 .github/claude.yml 에 CLAUDE_SKILLS_REPO, CLAUDE_SKILLS_REF, CLAUDE_SKILLS_GROUPS 를 적으면 엔진이 실행마다 내려받아 써요.
- 대시보드에서 고치면 기본 브랜치에 바로 올리지 않고 skills/ 로 시작하는 브랜치와 PR 로 올려요.
`;

interface TokenUser {
  login: string;
}

export async function createSkillsRepository(repo: string): Promise<void> {
  const url: string = makeRepositoryUrl(repo);
  await createPrivateRepository(repo);
  await addFirstFiles(url);
}

async function createPrivateRepository(repo: string): Promise<void> {
  const [owner, name]: string[] = repo.split("/");
  const user: TokenUser = await api.get<TokenUser>(`${GITHUB_API}/user`);
  const isMine: boolean = user.login.toLowerCase() === owner.toLowerCase();
  const createUrl: string = isMine ? `${GITHUB_API}/user/repos` : `${GITHUB_API}/orgs/${encodeURIComponent(owner)}/repos`;
  await api.post(createUrl, {
    name,
    private: true,
    auto_init: true,
    description: "에이전트가 함께 쓰는 스킬",
  });
}

async function addFirstFiles(url: string): Promise<void> {
  // auto_init 이 README 를 이미 만들어 두므로 그 sha 를 보내야 덮어쓸 수 있다
  const readme: TextFile = (await getTextFile("README.md", "", url)) ?? NO_FILE;
  const exampleText: string = makeSkillTemplate("example", "예시 스킬. 이 폴더를 본떠 새 스킬을 만들어요.");
  await addFile(url, "README.md", README, readme.sha);
  await addFile(url, "skills/common/example/SKILL.md", exampleText, "");
  await addFile(url, "skills/common/example/PURPOSE.md", makePurposeTemplate("example"), "");
}

function addFile(url: string, path: string, text: string, sha: string): Promise<void> {
  return saveTextFile({
    path,
    text,
    sha,
    message: `docs:${path} 추가`,
    repositoryApiUrl: url,
  });
}
