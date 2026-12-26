export interface DetectRule {
  readonly files: readonly string[];
  readonly deps: readonly string[];
  readonly ext: readonly string[];
}
