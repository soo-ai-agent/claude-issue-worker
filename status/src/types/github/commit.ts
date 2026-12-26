export interface Commit {
  readonly sha: string;
  readonly html_url: string;
  readonly commit: {
    readonly message: string;
    readonly committer: { readonly date: string };
  };
}
