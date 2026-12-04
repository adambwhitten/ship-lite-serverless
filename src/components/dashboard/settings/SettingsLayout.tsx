/**
 * SettingsLayout: the two-pane settings window: a sidebar of sections (with
 * search and a faint brand-pattern wash) beside a titled page of grouped rows.
 *
 * The caller describes its settings as rows; this owns navigation, search and
 * the row/card recipe, so every settings surface reads the same way: label and
 * description on the left, the control on the right, rows grouped into a
 * rounded card under a quiet heading.
 *
 * @module components/dashboard/settings/SettingsLayout
 */

import { useMemo, useState, type ReactNode } from 'react';
import { BrandPattern } from '../../brand/BrandPattern';
import { IconButton } from '../../primitives/IconButton';
import { CloseIcon, SearchIcon } from '@/components/icons';

export interface SettingsSectionDef<Id extends string> {
  id: Id;
  label: string;
  icon: ReactNode;
  /** Sidebar group heading this section sits under. */
  navGroup: string;
}

export interface SettingsRowDef<Id extends string> {
  id: string;
  section: Id;
  /** Card heading inside the page; rows sharing one are drawn as one card. */
  group: string;
  label: ReactNode;
  description?: ReactNode;
  /** Plain text the search matches against (label + description + synonyms). */
  searchText: string;
  control?: ReactNode;
  /** Put the control under the text instead of beside it (wide controls). */
  stacked?: boolean;
}

interface SettingsLayoutProps<Id extends string> {
  sections: SettingsSectionDef<Id>[];
  rows: SettingsRowDef<Id>[];
  active: Id;
  onActiveChange: (id: Id) => void;
  onClose: () => void;
  /** Content drawn above a section's rows (e.g. the About header). */
  pageHeaders?: Partial<Record<Id, ReactNode>>;
  /** Pinned to the bottom of the sidebar (e.g. the changelog link). */
  navFooter?: ReactNode;
}

function groupRows<Id extends string>(rows: SettingsRowDef<Id>[]) {
  const groups: { key: string; heading: string; rows: SettingsRowDef<Id>[] }[] = [];
  for (const row of rows) {
    const key = `${row.section}:${row.group}`;
    const existing = groups.find((g) => g.key === key);
    if (existing) existing.rows.push(row);
    else groups.push({ key, heading: row.group, rows: [row] });
  }
  return groups;
}

export function SettingsRow<Id extends string>({ row }: { row: SettingsRowDef<Id> }) {
  return (
    <div className={`settings-row${row.stacked ? ' settings-row--stacked' : ''}`}>
      <div className="settings-row-info">
        <span className="settings-row-label">{row.label}</span>
        {row.description && <span className="settings-row-description">{row.description}</span>}
      </div>
      {row.control && <div className="settings-row-control">{row.control}</div>}
    </div>
  );
}

/** A rounded card of rows under a quiet heading. */
export function SettingsCard({ heading, children }: { heading?: string; children: ReactNode }) {
  return (
    <section className="settings-card-group">
      {heading && <h3 className="settings-card-heading">{heading}</h3>}
      <div className="settings-card">{children}</div>
    </section>
  );
}

/** The on/off switch used by every settings row. */
export function SettingsSwitch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      className={`settings-toggle ${checked ? 'on' : 'off'}`}
      onClick={onChange}
      disabled={disabled}
      role="switch"
      aria-label={label}
      aria-checked={checked}
    >
      <span className="settings-toggle-track">
        <span className="settings-toggle-thumb" />
      </span>
    </button>
  );
}

export function SettingsLayout<Id extends string>({
  sections,
  rows,
  active,
  onActiveChange,
  onClose,
  pageHeaders,
  navFooter,
}: SettingsLayoutProps<Id>) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();

  const visibleRows = useMemo(
    () =>
      needle
        ? rows.filter((r) => r.searchText.toLowerCase().includes(needle))
        : rows.filter((r) => r.section === active),
    [rows, needle, active]
  );
  const navGroups = useMemo(() => {
    const out: { heading: string; items: SettingsSectionDef<Id>[] }[] = [];
    for (const s of sections) {
      const g = out.find((x) => x.heading === s.navGroup);
      if (g) g.items.push(s);
      else out.push({ heading: s.navGroup, items: [s] });
    }
    return out;
  }, [sections]);

  const activeSection = sections.find((s) => s.id === active);
  const title = needle ? 'Search' : (activeSection?.label ?? '');

  return (
    <div className="settings-window">
      <aside className="settings-nav">
        <BrandPattern className="settings-nav-pattern" mode="tile" />
        <div className="settings-nav-inner">
          <div className="settings-search">
            <SearchIcon size={14} />
            <input
              className="settings-search-input"
              type="search"
              placeholder="Search"
              aria-label="Search settings"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              data-autofocus
            />
          </div>
          <nav className="settings-nav-groups" aria-label="Settings sections">
            {navGroups.map((group) => (
              <div key={group.heading} className="settings-nav-group">
                <div className="settings-nav-heading">{group.heading}</div>
                {group.items.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`settings-nav-item${!needle && s.id === active ? ' is-active' : ''}`}
                    aria-current={!needle && s.id === active ? 'page' : undefined}
                    data-settings-section={s.id}
                    onClick={() => {
                      setQuery('');
                      onActiveChange(s.id);
                    }}
                  >
                    <span className="settings-nav-icon" aria-hidden="true">
                      {s.icon}
                    </span>
                    {s.label}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          {navFooter && <div className="settings-nav-footer">{navFooter}</div>}
        </div>
      </aside>

      <main className="settings-page">
        <IconButton
          variant="ghost"
          size="compact"
          className="settings-close"
          onClick={onClose}
          aria-label="Close settings"
          icon={<CloseIcon size={16} />}
        />
        <div className="settings-page-inner">
          <h2 className="settings-page-title">{title}</h2>
          {!needle && pageHeaders?.[active]}
          {visibleRows.length === 0 && needle ? (
            <p className="settings-empty-note">No settings match “{query.trim()}”.</p>
          ) : (
            groupRows(visibleRows).map((g) => (
              <SettingsCard key={g.key} heading={g.heading}>
                {g.rows.map((row) => (
                  <SettingsRow key={row.id} row={row} />
                ))}
              </SettingsCard>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
