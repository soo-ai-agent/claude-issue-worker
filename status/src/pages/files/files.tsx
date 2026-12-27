import { PageHeader } from "@/components/layouts/page-header";
import { CodeRequestForm } from "@/features/dashboard/components/code-request-form";
import { getSentCodeRequests } from "@/features/dashboard/utils/code-request";
import { findReviewedSha, findUnreviewedSha } from "@/features/dashboard/utils/merge-block";
import { FileBrowser } from "@/features/editor/components/files/file-browser";
import { BorrowedImpact } from "@/features/impact/components/borrowed-impact";
import { FileImpact } from "@/features/impact/components/file-impact";
import { EntryTree } from "@/features/workspace/components/entry-tree";
import { getRangeParam } from "@/utils/line-range";
import type {
  CodeRequestSlot,
  FileTreeSlot,
  FilesParts,
  ImpactSlot,
} from "@/features/editor/types";

function renderTree(slot: FileTreeSlot) {
  return <EntryTree {...slot} />;
}

function renderImpact({ isBorrowed, pr, ...rest }: ImpactSlot) {
  return isBorrowed ? <BorrowedImpact {...rest} /> : <FileImpact pr={pr} {...rest} />;
}

function renderRequestForm(slot: CodeRequestSlot) {
  return <CodeRequestForm key={getRangeParam(slot.range)} {...slot} />;
}

const PARTS: FilesParts = {
  renderTree,
  renderImpact,
  renderRequestForm,
  getSentRequests: getSentCodeRequests,
  findReviewedSha,
  findUnreviewedSha,
};

export function FilesRoute() {
  return (
    <div data-full-width="">
      <PageHeader title="파일" description="파일을 열어 고치고 커밋으로 올려요." />
      <FileBrowser parts={PARTS} />
    </div>
  );
}
