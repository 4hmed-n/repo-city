import { formatBytes } from '../core/stats';
import type { RepoStats } from '../types';

export interface RepoSummary {
  name: string;
  stats: RepoStats;
}

/** A text summary of every loaded repository, also read by screen readers. */
export function renderStats(container: HTMLElement, repos: RepoSummary[]): void {
  container.replaceChildren(
    ...repos.map((repo) => {
      const section = document.createElement('section');
      section.className = 'repo-stats';

      const heading = document.createElement('h3');
      heading.textContent = repo.name;

      const list = document.createElement('dl');
      const row = (term: string, value: string): void => {
        const dt = document.createElement('dt');
        dt.textContent = term;
        const dd = document.createElement('dd');
        dd.textContent = value;
        list.append(dt, dd);
      };
      row('Files', String(repo.stats.fileCount));
      row('Size', formatBytes(repo.stats.totalBytes));

      const types = document.createElement('p');
      types.className = 'repo-types';
      const typesLabel = document.createElement('span');
      typesLabel.textContent = 'Top types ';
      types.append(
        typesLabel,
        repo.stats.topExtensions.length === 0
          ? 'none'
          : repo.stats.topExtensions.map((entry) => `${entry.ext} ${entry.count}`).join(', '),
      );

      section.append(heading, list, types);
      return section;
    }),
  );
}
