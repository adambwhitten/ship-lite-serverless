import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { mockInvokeResponse } from '../../test/setup';
import { GitHubCalendar, contributionLevel } from './GitHubCalendar';

describe('contributionLevel', () => {
  it('is 0 for empty days and scales the rest against the busiest day', () => {
    expect(contributionLevel(0, 10)).toBe(0);
    expect(contributionLevel(1, 10)).toBe(1);
    expect(contributionLevel(10, 10)).toBe(4);
    expect(contributionLevel(3, 0)).toBe(0);
  });
});

describe('GitHubCalendar', () => {
  it('shows the total, the account, and one cell per day from gh', async () => {
    mockInvokeResponse('get_github_contributions', {
      login: 'example-user',
      total: 3,
      days: [
        { date: '2026-01-04', count: 0 },
        { date: '2026-01-05', count: 2 },
        { date: '2026-01-06', count: 1 },
      ],
    });
    const { container } = render(<GitHubCalendar />);
    expect(await screen.findByText('3 contributions in the last year')).toBeInTheDocument();
    expect(screen.getByText('@example-user')).toBeInTheDocument();
    expect(
      container.querySelectorAll('.activity-calendar-cells .activity-calendar-cell')
    ).toHaveLength(3);
    expect(screen.getByTitle(/2 contributions on/)).toHaveClass('level-4');
  });
});
