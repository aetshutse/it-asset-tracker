import { ASSET_STATUSES } from '../../types/api';
import type { AssetStatus } from '../../types/api';

export const STATUS_LABELS: Record<AssetStatus, string> = {
  AVAILABLE: 'Available',
  IN_USE: 'In use',
  MAINTENANCE: 'Maintenance',
  RETIRED: 'Retired',
};

export const STATUS_TONE_STYLES: Record<AssetStatus, string> = {
  AVAILABLE:
    'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]',
  IN_USE:
    'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
  MAINTENANCE:
    'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  RETIRED:
    'border-[var(--border-muted)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
};

export const MANUAL_ASSET_STATUSES = ASSET_STATUSES.filter(
  (status) => status !== 'IN_USE',
);
