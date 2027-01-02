import type { JSX } from "react";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";

interface IssueTab {
  name: string;
  label: string;
}

interface TabGroup {
  label: string;
  tabs: IssueTab[];
}

const TAB_GROUPS: TabGroup[] = [
  { label: "개요", tabs: [{ name: "overview", label: "개요" }] },
  {
    label: "내용",
    tabs: [
      { name: "body", label: "본문" },
      { name: "plan", label: "계획" },
      { name: "prompt", label: "지시문" },
    ],
  },
  {
    label: "작업",
    tabs: [
      { name: "relay", label: "역할별" },
      { name: "work", label: "진행" },
      { name: "commits", label: "커밋" },
      { name: "code", label: "코드" },
      { name: "activity", label: "활동" },
    ],
  },
  {
    label: "검증",
    tabs: [
      { name: "test", label: "테스트" },
      { name: "review", label: "리뷰" },
      { name: "pr", label: "PR" },
    ],
  },
  { label: "타임라인", tabs: [{ name: "timeline", label: "타임라인" }] },
];

export function IssueTabs({ issueNumber, tab }: { issueNumber: number; tab: string }): JSX.Element {
  const shownTab: string = tab === "edit" ? "body" : tab;
  const openGroup: TabGroup | undefined = TAB_GROUPS.find((group: TabGroup): boolean => group.tabs.some((item: IssueTab): boolean => item.name === shownTab));
  const groupItems: SubMenuItem[] = TAB_GROUPS.map(
    (group: TabGroup): SubMenuItem => ({
      to: `/issues/${issueNumber}/${group.tabs[0].name}`,
      label: group.label,
      isActive: (): boolean => group === openGroup,
    }),
  );
  return (
    <>
      <SubMenu items={groupItems} label="이슈 메뉴" />
      {openGroup !== undefined && openGroup.tabs.length > 1 ? <TabMenu issueNumber={issueNumber} group={openGroup} shownTab={shownTab} /> : <></>}
    </>
  );
}

function TabMenu({ issueNumber, group, shownTab }: { issueNumber: number; group: TabGroup; shownTab: string }): JSX.Element {
  const items: SubMenuItem[] = group.tabs.map(
    (item: IssueTab): SubMenuItem => ({
      to: `/issues/${issueNumber}/${item.name}`,
      label: item.label,
      isActive: (): boolean => item.name === shownTab,
    }),
  );
  return <SubMenu items={items} label={`${group.label} 하위 탭`} level={2} />;
}
