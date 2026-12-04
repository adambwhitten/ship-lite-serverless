/**
 * DashboardPreferencesCard — dashboard sidebar shortcuts for settings and updates.
 *
 * @module components/DashboardPreferencesCard
 */

import { SettingsIcon } from '@/components/icons';
import { Button } from '../primitives/Button';
import { DashboardCardDisclosure } from './DashboardCardDisclosure';

interface DashboardPreferencesCardProps {
  onOpenSettings: () => void;
}

/**
 * Renders dashboard preference shortcuts and records their click events.
 * @param props - Callback that opens settings.
 */
export function DashboardPreferencesCard({ onOpenSettings }: DashboardPreferencesCardProps) {
  return (
    <DashboardCardDisclosure
      storageKey="shipstudio.dashboard.preferencesExpanded"
      defaultExpanded
      title="Preferences"
      subtitle={
        <p className="dashboard-card-subtitle text-style-body-medium">Adjust app settings.</p>
      }
    >
      <div className="dashboard-card-rows">
        <Button
          variant="default"
          size="default"
          width="hug"
          className="dashboard-card-row"
          data-education-id="settings-button"
          onClick={onOpenSettings}
        >
          <div className="dashboard-card-row-icon">
            <SettingsIcon size={18} />
          </div>
          <div className="dashboard-card-row-main">
            <div className="dashboard-card-row-name text-style-body-medium">Settings</div>
            <div className="dashboard-card-row-status text-style-control">
              Dashboard widgets, compact mode, learn mode
            </div>
          </div>
        </Button>
      </div>
    </DashboardCardDisclosure>
  );
}
