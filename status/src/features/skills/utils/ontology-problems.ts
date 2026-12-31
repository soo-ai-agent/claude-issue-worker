// 검사 규칙은 스킬 저장소의 CI, README 「용어집」과 같아야 한다
import { groupSkills, type SkillGroup } from "@/features/skills/utils/shared-skills";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";

export function findParentProblems(terms: readonly Term[]): string[] {
  const termById: Map<string, Term> = new Map(terms.map((term: Term): [string, Term] => [term.id, term]));
  const problems: string[] = [];
  for (const term of terms) {
    for (const parentId of term.parentIds) {
      if (!termById.has(parentId)) {
        problems.push(`용어 ${term.id} 의 is-a 에 용어집에 없는 ${parentId} 가 있어요.`);
      }
    }
  }
  for (const cycle of findCycles(termById)) {
    problems.push(`is-a 가 돌아요: ${cycle.join(" → ")}`);
  }
  return problems;
}

function findCycles(termById: Map<string, Term>): string[][] {
  const cycles: string[][] = [];
  const checkedIds: Set<string> = new Set<string>();

  function checkParents(id: string, trail: readonly string[]): void {
    if (trail.includes(id)) {
      const cycleStart: number = trail.indexOf(id);
      cycles.push([...trail.slice(cycleStart), id]);
      return;
    }
    if (checkedIds.has(id)) {
      return;
    }
    const parentIds: Set<string> = new Set(termById.get(id)?.parentIds);
    for (const parentId of parentIds) {
      if (termById.has(parentId)) {
        checkParents(parentId, [...trail, id]);
      }
    }
    checkedIds.add(id);
  }

  for (const id of termById.keys()) {
    checkParents(id, []);
  }
  return cycles;
}

export function findAliasProblems(terms: readonly Term[]): string[] {
  const problems: string[] = [];
  const ownerIdByName: Map<string, string> = new Map(terms.map((term: Term): [string, string] => [term.id, term.id]));
  for (const term of terms) {
    for (const alias of term.aliases) {
      const ownerId: string | undefined = ownerIdByName.get(alias);
      if (ownerId === undefined) {
        ownerIdByName.set(alias, term.id);
      } else if (ownerId !== term.id) {
        problems.push(`용어 ${term.id} 의 alias ${alias} 가 용어 ${ownerId} 의 이름과 겹쳐요.`);
      }
    }
  }
  return problems;
}

export function findUnreadProblems(skills: readonly SharedSkill[]): string[] {
  const unreadSkills: SharedSkill[] = skills.filter((skill: SharedSkill): boolean => skill.text === "");
  if (unreadSkills.length === 0) {
    return [];
  }
  return [`SKILL.md 본문을 읽지 못한 스킬이 ${unreadSkills.length}개 있어요. 이 스킬들은 그룹 이름으로만 분류해서 아래 결과가 틀릴 수 있어요.`];
}

export function findAppliesToProblems(skills: readonly SkillNode[], terms: readonly Term[]): string[] {
  const problems: string[] = [];
  const termIds: string[] = terms.map((term: Term): string => term.id);
  const termIdByAlias: Map<string, string> = new Map<string, string>();
  for (const term of terms) {
    for (const alias of term.aliases) {
      termIdByAlias.set(alias, term.id);
    }
  }
  for (const skill of skills) {
    const where: string = `스킬 ${skill.group}/${skill.name} 의 applies-to 에`;
    for (const id of skill.appliesTo) {
      if (termIds.includes(id)) {
        continue;
      }
      const termId: string | undefined = termIdByAlias.get(id);
      if (termId === undefined) {
        problems.push(`${where} 용어집에 없는 ${id} 가 있어요.`);
      } else {
        problems.push(`${where} 다른 이름 ${id} 를 썼어요. 본 이름 ${termId} 를 쓰세요.`);
      }
    }
  }
  return problems;
}

export function findGroupProblems(skills: readonly SkillNode[]): string[] {
  const lostSkills: SkillNode[] = skills.filter((skill: SkillNode): boolean => !skill.hasAppliesTo && skill.appliesTo.length === 0);
  return groupSkills(lostSkills).map((found: SkillGroup<SkillNode>): string => {
    const names: string = found.skills.map((skill: SkillNode): string => skill.name).join(", ");
    return `그룹 ${found.group} 의 스킬 ${names} 는 applies-to 가 없고 그룹 이름도 용어가 아니에요. 그룹 ${found.group} 을 용어집에 더하거나 스킬에 applies-to 를 적어 주세요.`;
  });
}
