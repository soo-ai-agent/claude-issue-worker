import type { JSX } from "react";
import { SubMenu } from "@/components/layouts/sub-menu";
import { getIssuePath } from "@/config/paths";

const TAB_GROUPS = [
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

export function IssueTabs({ issueNumber, tab }: { issueNumber: number; tab: string | undefined }): JSX.Element {
  const shownTab: string | undefined = tab === "edit" ? "body" : tab;
  const openGroup = TAB_GROUPS.find((group): boolean => group.tabs.some((item): boolean => item.name === shownTab));
  const groupItems = TAB_GROUPS.map((group) => ({
    to: getIssuePath(issueNumber, group.tabs[0].name),
    label: group.label,
    isActive: (): boolean => group === openGroup,
  }));
  const tabItems = (openGroup?.tabs ?? []).map((item) => ({
    to: getIssuePath(issueNumber, item.name),
    label: item.label,
    isActive: (): boolean => item.name === shownTab,
  }));
  return (
    <>
      <SubMenu items={groupItems} label="이슈 메뉴" />
      {openGroup !== undefined && tabItems.length > 1 ? <SubMenu items={tabItems} label={`${openGroup.label} 하위 탭`} level={2} /> : <></>}
    </>
  );
}
