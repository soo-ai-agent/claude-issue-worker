import { parseSkill } from "@/features/brain/utils/note";
import { type SkillRow, SkillSource } from "@/features/skills/types";
import type { BrainNote, BrainSkill, BrainSkillGroup } from "@/features/brain/types";

export function makeSkillGroups(skills: readonly SkillRow[]): BrainSkillGroup[] {
  const rowsByGroup: Map<string, SkillRow[]> = new Map<string, SkillRow[]>();
  for (const skill of skills) {
    const groupName: string = getGroupName(skill);
    rowsByGroup.set(groupName, [...(rowsByGroup.get(groupName) ?? []), skill]);
  }
  return [...rowsByGroup].map(([groupName, rows]: [string, SkillRow[]]): BrainSkillGroup => makeSkillGroup(groupName, rows));
}

// 스킬끼리는 서로를 적지 않는 일이 많아, 그룹마다 점을 하나 두고 그 그룹의 스킬을 모두 잇는다
function makeSkillGroup(groupName: string, rows: readonly SkillRow[]): BrainSkillGroup {
  const text: string = rows.map(({ name, description }: SkillRow): string => `- **${name}** ${description}`).join("\n");
  const note: BrainNote = {
    ...parseSkill({ path: groupName, text }),
    mentionedNames: rows.map((row: SkillRow): string => row.name),
  };
  const [firstRow]: readonly SkillRow[] = rows;
  return {
    note,
    text,
    link: "/skills/list",
    location: firstRow.path.slice(0, firstRow.path.lastIndexOf("/")),
    skills: rows.map(makeBrainSkill),
  };
}

function getGroupName({ source, path }: SkillRow): string {
  if (source === SkillSource.LOCAL) {
    return "이 저장소 스킬";
  }
  // 예: skills/web/react -> web 스킬
  const [, group]: string[] = path.split("/");
  return `${group} 스킬`;
}

function makeBrainSkill({ source, path, text }: SkillRow): BrainSkill {
  const filePath: string = `${path}/SKILL.md`;
  // 공유 스킬의 폴더(skills/<그룹>/<이름>)는 「스킬」 화면의 주소와 모양이 같다
  const link: string = source === SkillSource.SHARED ? `/${path}` : `/files?path=${encodeURIComponent(filePath)}`;
  return { note: parseSkill({ path: filePath, text }), location: filePath, text, link };
}
