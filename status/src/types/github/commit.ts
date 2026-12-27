export interface Commit {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    committer: { date: string };
  };
}
