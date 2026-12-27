import { Section } from "@/components/ui/section";
import { CaptureCard } from "@/features/tests/components/capture-card";
import type { CaptureGroup } from "@/features/tests/types/capture-group";
import styles from "./tests.module.css";

export function CaptureGroupSection({
  group,
  onOpen,
}: {
  group: CaptureGroup;
  onOpen: (name: string) => void;
}) {
  return (
    <Section title={`${group.title} ${group.shots.length}장`} card={false}>
      <div className={styles.captures} data-kind={group.kind}>
        {group.shots.map((shot) => (
          <CaptureCard key={shot.name} shot={shot} onOpen={onOpen} />
        ))}
      </div>
    </Section>
  );
}
