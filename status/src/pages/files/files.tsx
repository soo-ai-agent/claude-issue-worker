import type { JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { CodeRequestForm } from "@/features/dashboard/components/code-request-form";
import { getSentCodeRequests } from "@/features/dashboard/utils/code-request";
import { findReviewedSha, findUnreviewedSha } from "@/features/dashboard/utils/merge-block";
import { FileBrowser } from "@/features/editor/components/files/file-browser";
import type { CodeRequestSlot } from "@/features/editor/types/code-request-slot";
import type { FileTreeSlot } from "@/features/editor/types/file-tree-slot";
import type { FilesParts } from "@/features/editor/types/files-parts";
import type { ImpactSlot } from "@/features/editor/types/impact-slot";
import { BorrowedImpact } from "@/features/impact/components/borrowed-impact";
import { FileImpact } from "@/features/impact/components/file-impact";
import { EntryTree } from "@/features/workspace/components/entry-tree";
import { getRangeParam } from "@/utils/line-range";

function renderTree(slot: FileTreeSlot): JSX.Element {
  return <EntryTree {...slot} />;
}

function renderImpact({isBorrowed, pr, ...rest}: ImpactSlot): JSX.Element {
  return isBorrowed ? <BorrowedImpact {...rest} /> : <FileImpact pr={pr} {...rest} />;
}

function renderRequestForm(slot: CodeRequestSlot): JSX.Element {
  return <CodeRequestForm key={getRangeParam(slot.range)} {...slot} />;
}

const PARTS: FilesParts = {
  renderTree: renderTree,
  renderImpact: renderImpact,
  renderRequestForm: renderRequestForm,
  getSentRequests: getSentCodeRequests,
  findReviewedSha: findReviewedSha,
  findUnreviewedHead: findUnreviewedSha,
};

export function FilesRoute(): JSX.Element {
  return (
    <div data-full-width="">
      <PageHeader title="파일" description="파일을 열어 고치고 커밋으로 올려요." />
      <FileBrowser parts={PARTS} />
    </div>
  );
}
