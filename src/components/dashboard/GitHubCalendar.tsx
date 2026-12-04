/**
 * GitHubCalendar — the last year of GitHub contributions as a heatmap.
 *
 * Data comes straight from GitHub's API through `gh` (signed in as the active
 * workspace), so no third-party service sees the username. Private
 * contributions count only when that login has the `read:user` scope; without
 * it a note says so and offers the command that grants it. Rendered as a plain CSS grid in the monochrome palette.
 *
 * @module components/dashboard/GitHubCalendar
 */

import { useEffect, useMemo, useState } from 'react';
import {
  getGithubContributions,
  type ContributionCalendar,
  type ContributionDay,
} from '../../lib/github';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { TextButton } from '../primitives/TextButton';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 0–4, relative to the busiest day, so a light year still shows shape. */
export function contributionLevel(count: number, max: number): number {
  if (count <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
}

function label(day: ContributionDay): string {
  const date = new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  if (day.count === 0) return `No contributions on ${date}`;
  return `${day.count} contribution${day.count === 1 ? '' : 's'} on ${date}`;
}

export function GitHubCalendar() {
  const [calendar, setCalendar] = useState<ContributionCalendar | null>(null);
  const [failed, setFailed] = useState(false);
  const { copy, isCopied: copied } = useCopyToClipboard();

  useEffect(() => {
    let cancelled = false;
    getGithubContributions()
      .then((data) => !cancelled && setCalendar(data))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const { weeks, monthLabels, max } = useMemo(() => {
    const days = calendar?.days ?? [];
    const weeks: (ContributionDay | null)[][] = [];
    // GitHub weeks start on Sunday; pad the first week so rows line up by weekday.
    const leading = days.length > 0 ? new Date(`${days[0].date}T00:00:00`).getDay() : 0;
    const cells: (ContributionDay | null)[] = [
      ...Array.from({ length: leading }, () => null),
      ...days,
    ];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    const monthLabels: { week: number; text: string }[] = [];
    let lastMonth = -1;
    weeks.forEach((week, index) => {
      const first = week.find((d): d is ContributionDay => d !== null);
      if (!first) return;
      const month = new Date(`${first.date}T00:00:00`).getMonth();
      if (month !== lastMonth) {
        // Skip a label crammed into the first partial week.
        if (!(index === 0 && week.filter(Boolean).length < 4)) {
          monthLabels.push({ week: index, text: MONTHS[month] });
        }
        lastMonth = month;
      }
    });
    return { weeks, monthLabels, max: Math.max(0, ...days.map((d) => d.count)) };
  }, [calendar]);

  if (failed) return null;

  return (
    <section className="activity-calendar dashboard-panel" aria-label="GitHub contributions">
      <header className="activity-calendar-header">
        <span className="activity-calendar-title">
          {calendar
            ? `${calendar.total.toLocaleString()} contribution${calendar.total === 1 ? '' : 's'} in the last year`
            : 'Loading contributions…'}
        </span>
        {calendar?.login && <span className="activity-calendar-login">@{calendar.login}</span>}
      </header>
      <div className="activity-calendar-scroll">
        <div
          className="activity-calendar-grid"
          style={{ ['--weeks' as string]: Math.max(weeks.length, 53) }}
        >
          <div className="activity-calendar-months" aria-hidden="true">
            {monthLabels.map((m) => (
              <span key={`${m.week}-${m.text}`} style={{ gridColumn: m.week + 1 }}>
                {m.text}
              </span>
            ))}
          </div>
          <div className="activity-calendar-cells">
            {calendar
              ? weeks.map((week, w) =>
                  week.map((day, d) =>
                    day ? (
                      <span
                        key={day.date}
                        className={`activity-calendar-cell level-${contributionLevel(day.count, max)}`}
                        style={{ gridColumn: w + 1, gridRow: d + 1 }}
                        title={label(day)}
                      />
                    ) : null
                  )
                )
              : Array.from({ length: 53 * 7 }, (_, i) => (
                  <span key={i} className="activity-calendar-cell is-loading" />
                ))}
          </div>
        </div>
      </div>
      {calendar?.missingPrivateAccess && calendar.accessCommand && (
        <p className="activity-calendar-note">
          Private repositories aren&apos;t counted, because this GitHub login can&apos;t see them.{' '}
          <TextButton onClick={() => void copy(calendar.accessCommand ?? '')}>
            {copied ? 'Copied' : 'Copy the fix'}
          </TextButton>{' '}
          and run it in a terminal, then reopen Ship Lite.
        </p>
      )}
      <footer className="activity-calendar-legend" aria-hidden="true">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <span key={level} className={`activity-calendar-cell level-${level}`} />
        ))}
        <span>More</span>
      </footer>
    </section>
  );
}
