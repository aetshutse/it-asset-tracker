import { useState } from 'react';
import { assetApi, getApiErrorMessage, isNetworkError } from '../../api/client';
import type { AssetResponse, AssetStatus } from '../../types/api';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import {
  LaptopIcon,
  PlusIcon,
  SearchIcon,
} from '../../components/ui/Icons';
import { AssetFormModal } from './AssetFormModal';
import {
  MANUAL_ASSET_STATUSES,
  STATUS_LABELS,
  STATUS_TONE_STYLES,
} from './assetStatus';

interface AssetsPageProps {
  assets: AssetResponse[];
  loading: boolean;
  externalToast?: string | null;
  onClearExternalToast?: () => void;
  onOpenCheckout: (preselectedAssetId?: string) => void;
  onDataChanged: () => Promise<void>;
  onNetworkFailure: (message: string) => void;
}

export function AssetsPage({
  assets,
  loading,
  externalToast,
  onClearExternalToast,
  onOpenCheckout,
  onDataChanged,
  onNetworkFailure,
}: AssetsPageProps) {
  const [assetFormOpen, setAssetFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<AssetResponse | null>(null);

  const [statusFilter, setStatusFilter] = useState<'ALL' | AssetStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  const [assetToDelete, setAssetToDelete] = useState<AssetResponse | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const totalCount = assets.length;
  const availableCount = assets.filter((a) => a.status === 'AVAILABLE').length;
  const inUseCount = assets.filter((a) => a.status === 'IN_USE').length;
  const maintenanceCount = assets.filter(
    (a) => a.status === 'MAINTENANCE',
  ).length;
  const retiredCount = assets.filter((a) => a.status === 'RETIRED').length;

  const statusSummary: Array<{ key: string; label: string; count: number }> = [
    {
      key: 'ALL',
      label: 'Total assets',
      count: totalCount,
    },
    {
      key: 'AVAILABLE',
      label: 'Available',
      count: availableCount,
    },
    {
      key: 'IN_USE',
      label: 'In use',
      count: inUseCount,
    },
    {
      key: 'MAINTENANCE',
      label: 'Maintenance',
      count: maintenanceCount,
    },
    {
      key: 'RETIRED',
      label: 'Retired',
      count: retiredCount,
    },
  ];

  const filteredAssets = assets.filter((asset) => {
    if (statusFilter !== 'ALL' && asset.status !== statusFilter) {
      return false;
    }
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return true;
    }
    return (
      asset.assetTag.toLowerCase().includes(query) ||
      asset.deviceType.toLowerCase().includes(query) ||
      asset.modelName.toLowerCase().includes(query) ||
      (asset.serialNumber?.toLowerCase().includes(query) ?? false) ||
      (asset.assignedEmployeeName?.toLowerCase().includes(query) ?? false)
    );
  });

  function openNewAssetForm() {
    setEditingAsset(null);
    setAssetFormOpen(true);
  }

  function openEditAssetForm(asset: AssetResponse) {
    setEditingAsset(asset);
    setAssetFormOpen(true);
  }

  function closeAssetForm() {
    setAssetFormOpen(false);
    setEditingAsset(null);
  }

  function clearAssetMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
    onClearExternalToast?.();
  }

  async function handleInlineStatusChange(
    asset: AssetResponse,
    nextStatus: AssetStatus,
  ) {
    if (nextStatus === asset.status) {
      return;
    }
    setErrorMessage(null);
    setSuccessMessage(null);
    onClearExternalToast?.();
    setBusyAssetId(asset.id);

    try {
      const updated = await assetApi.updateStatus(asset.id, nextStatus);
      setSuccessMessage(
        `Updated ${updated.assetTag} to ${STATUS_LABELS[updated.status]}.`,
      );
      await onDataChanged();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Could not update asset status.');
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      } else {
        setErrorMessage(msg);
      }
    } finally {
      setBusyAssetId(null);
    }
  }

  async function confirmDelete() {
    if (!assetToDelete) {
      return;
    }
    setErrorMessage(null);
    setSuccessMessage(null);
    onClearExternalToast?.();
    setBusyAssetId(assetToDelete.id);

    try {
      await assetApi.remove(assetToDelete.id);
      setSuccessMessage(`Removed asset ${assetToDelete.assetTag}.`);
      setAssetToDelete(null);
      await onDataChanged();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Could not delete asset.');
      setAssetToDelete(null);
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      } else {
        setErrorMessage(msg);
      }
    } finally {
      setBusyAssetId(null);
    }
  }

  const activeToast = externalToast ?? successMessage;

  return (
    <div className="space-y-6">
      <AssetFormModal
        open={assetFormOpen}
        asset={editingAsset}
        onClose={closeAssetForm}
        onMutationStart={clearAssetMessages}
        onSuccess={setSuccessMessage}
        onDataChanged={onDataChanged}
      />

      <ConfirmDialog
        open={assetToDelete !== null}
        title={
          assetToDelete
            ? `Delete ${assetToDelete.assetTag}?`
            : 'Delete asset?'
        }
        description={
          assetToDelete
            ? `This permanently deletes "${assetToDelete.modelName}" (${assetToDelete.assetTag}). Devices with allocation history cannot be deleted and should be marked Retired instead.`
            : ''
        }
        confirmLabel="Delete asset"
        busy={assetToDelete !== null && busyAssetId === assetToDelete.id}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setAssetToDelete(null)}
      />

      {/* Page Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] leading-[1.2] font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
            All assets
          </h1>
          <p className="mt-1 text-[15px] leading-[1.55] text-[var(--text-secondary)]">
            Track hardware availability, assigned custodians, and lifecycle
            states.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openNewAssetForm}
            className="ui-btn-primary flex-1 sm:flex-initial"
          >
            <PlusIcon className="h-4 w-4" />
            <span>New asset</span>
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3.5 text-[14px] leading-[1.5] text-[var(--status-danger)]"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="inline-flex min-h-11 shrink-0 items-center justify-center px-2 font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-[var(--status-danger)] sm:min-h-10"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeToast && (
        <div className="flex items-start justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3.5 text-[14px] leading-[1.5] text-[var(--status-success)]">
          <span>{activeToast}</span>
          <button
            type="button"
            onClick={() => {
              setSuccessMessage(null);
              onClearExternalToast?.();
            }}
            className="inline-flex min-h-11 shrink-0 items-center justify-center px-2 font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-[var(--status-success)] sm:min-h-10"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Quiet status summary; filtering is handled by the controls below */}
      <section
        aria-label="Asset status summary"
        aria-busy={loading && assets.length === 0}
        className="border-y border-[var(--border-subtle)] py-3"
      >
        <dl className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
          {statusSummary.map((item) => (
            <div key={item.key} className="flex items-baseline gap-1.5">
              <dt className="text-[13px] font-medium text-[var(--text-secondary)]">
                {item.label}
              </dt>
              <dd className="text-[14px] font-semibold text-[var(--text-primary)] tabular-nums">
                {loading && assets.length === 0 ? (
                  <span
                    aria-hidden="true"
                    className="inline-block h-4 w-5 animate-pulse rounded bg-[var(--bg-subtle)] align-middle"
                  />
                ) : (
                  item.count
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Clean Labeled Filter Row (Notes-Style Relaxed Filter Layout) */}
      <section
        aria-label="Filter inventory"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:max-w-2xl"
      >
        <div>
          <label htmlFor="filter-asset-search" className="ui-label">
            Filter by keyword
          </label>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              id="filter-asset-search"
              type="search"
              placeholder="Search tag, model, serial, or custodian..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="ui-input pl-10"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-asset-status" className="ui-label">
            Filter by status
          </label>
          <select
            id="filter-asset-status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | AssetStatus)
            }
            className="ui-input"
          >
            <option value="ALL">All statuses ({totalCount})</option>
            <option value="AVAILABLE">Available ({availableCount})</option>
            <option value="IN_USE">In use ({inUseCount})</option>
            <option value="MAINTENANCE">
              Maintenance ({maintenanceCount})
            </option>
            <option value="RETIRED">Retired ({retiredCount})</option>
          </select>
        </div>
      </section>

      {/* Inventory Content */}
      <section className="ui-card overflow-hidden">
        {loading && assets.length === 0 ? (
          <div className="divide-y divide-[var(--border-subtle)] p-5">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="flex animate-pulse items-center justify-between gap-4 py-4"
              >
                <div className="h-5 w-24 rounded-[var(--radius-control)] bg-[var(--bg-subtle)]" />
                <div className="h-5 w-48 rounded-[var(--radius-control)] bg-[var(--bg-subtle)]" />
                <div className="hidden h-5 w-28 rounded-[var(--radius-control)] bg-[var(--bg-subtle)] sm:block" />
                <div className="h-8 w-28 rounded-[var(--radius-control)] bg-[var(--bg-subtle)]" />
              </div>
            ))}
          </div>
        ) : filteredAssets.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <LaptopIcon className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-[17px] font-bold text-[var(--text-primary)]">
              {assets.length === 0
                ? 'No hardware registered yet'
                : 'No matching assets'}
            </h3>
            <p className="mt-1.5 max-w-md text-[15px] leading-[1.55] text-[var(--text-secondary)]">
              {assets.length === 0
                ? 'Add your first laptop, monitor, or peripheral to start tracking availability and custody.'
                : 'No devices match your current search or lifecycle filter.'}
            </p>
            {assets.length > 0 && (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="ui-btn-secondary"
                >
                  Reset filters
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Cards (< 768px) */}
            <div className="divide-y divide-[var(--border-subtle)] md:hidden">
              {filteredAssets.map((asset) => {
                const isBusy = busyAssetId === asset.id;
                return (
                  <article key={asset.id} className="space-y-3.5 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="ui-tag">{asset.assetTag}</span>
                          <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                            {asset.deviceType}
                          </span>
                        </div>
                        <h3 className="mt-2 truncate text-[16px] font-bold text-[var(--text-primary)]">
                          {asset.modelName}
                        </h3>
                        {asset.serialNumber && (
                          <p className="mt-0.5 truncate text-[13px] text-[var(--text-secondary)] tabular-nums">
                            S/N: {asset.serialNumber}
                          </p>
                        )}
                      </div>

                      {asset.status === 'IN_USE' ? (
                        <div className="flex shrink-0 flex-col items-start gap-1">
                          <span
                            className={`inline-flex h-11 items-center rounded-[var(--radius-control)] border px-3 text-[13px] font-semibold ${STATUS_TONE_STYLES.IN_USE}`}
                          >
                            In use
                          </span>
                          <span className="text-[13px] leading-5 text-[var(--text-secondary)]">
                            Return via Custody
                          </span>
                        </div>
                      ) : (
                        <select
                          aria-label={`Status for ${asset.assetTag}`}
                          value={asset.status}
                          disabled={isBusy}
                          onChange={(e) =>
                            void handleInlineStatusChange(
                              asset,
                              e.target.value as AssetStatus,
                            )
                          }
                          className={`h-11 shrink-0 rounded-[var(--radius-control)] border px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-50 ${STATUS_TONE_STYLES[asset.status]}`}
                        >
                          {MANUAL_ASSET_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="text-[14px] text-[var(--text-secondary)]">
                      <span className="font-medium text-[var(--text-primary)]">
                        Custodian:{' '}
                      </span>
                      {asset.assignedEmployeeName ?? 'Unassigned'}
                    </div>

                    {asset.notes && (
                      <p className="line-clamp-2 text-[14px] text-[var(--text-secondary)]">
                        {asset.notes}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {asset.status === 'AVAILABLE' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onOpenCheckout(asset.id)}
                          className="ui-btn-row-accent flex-1"
                        >
                          Check out
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditAssetForm(asset)}
                        className="ui-btn-row flex-1"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setAssetToDelete(asset)}
                        className="ui-btn-row-danger flex-1"
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop & Tablet Table (>= 768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-[var(--border-subtle)] text-left">
                <thead className="bg-[var(--bg-subtle)]/75">
                  <tr className="text-[13px] font-semibold text-[var(--text-secondary)]">
                    <th className="px-5 py-3.5">Asset tag</th>
                    <th className="px-5 py-3.5">Device &amp; model</th>
                    <th className="px-5 py-3.5">Serial number</th>
                    <th className="px-5 py-3.5">Custodian</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Notes</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)] text-[14px]">
                  {filteredAssets.map((asset) => {
                    const isBusy = busyAssetId === asset.id;
                    return (
                      <tr
                        key={asset.id}
                        className="transition-colors duration-150 ease-out hover:bg-[var(--bg-subtle)]/45"
                      >
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className="ui-tag">{asset.assetTag}</span>
                        </td>
                        <td className="max-w-[230px] px-5 py-4">
                          <div className="truncate font-semibold text-[var(--text-primary)]">
                            {asset.modelName}
                          </div>
                          <div className="truncate text-[13px] text-[var(--text-secondary)]">
                            {asset.deviceType}
                          </div>
                        </td>
                        <td className="max-w-[160px] truncate px-5 py-4 text-[var(--text-secondary)] tabular-nums">
                          {asset.serialNumber ?? (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                        <td className="max-w-[180px] truncate px-5 py-4">
                          {asset.assignedEmployeeName ? (
                            <span className="inline-flex max-w-full items-center truncate rounded-[var(--radius-control)] bg-[var(--accent-soft)] px-2.5 py-1 text-[13px] font-semibold text-[var(--status-info)]">
                              {asset.assignedEmployeeName}
                            </span>
                          ) : (
                            <span className="text-[var(--text-muted)]">
                              Unassigned
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {asset.status === 'IN_USE' ? (
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`inline-flex h-8 items-center rounded-[var(--radius-control)] border px-2.5 text-[13px] font-semibold ${STATUS_TONE_STYLES.IN_USE}`}
                              >
                                In use
                              </span>
                              <span className="text-[13px] leading-5 text-[var(--text-secondary)]">
                                Return via Custody
                              </span>
                            </div>
                          ) : (
                            <select
                              aria-label={`Status for ${asset.assetTag}`}
                              value={asset.status}
                              disabled={isBusy}
                              onChange={(e) =>
                                void handleInlineStatusChange(
                                  asset,
                                  e.target.value as AssetStatus,
                                )
                              }
                              className={`h-10 rounded-[var(--radius-control)] border px-2.5 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-50 ${STATUS_TONE_STYLES[asset.status]}`}
                            >
                              {MANUAL_ASSET_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {STATUS_LABELS[st]}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td
                          className="max-w-[210px] truncate px-5 py-4 text-[var(--text-secondary)]"
                          title={asset.notes ?? undefined}
                        >
                          {asset.notes ?? (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {asset.status === 'AVAILABLE' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onOpenCheckout(asset.id)}
                                className="ui-btn-row-accent"
                              >
                                Check out
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openEditAssetForm(asset)}
                              className="ui-btn-row"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setAssetToDelete(asset)}
                              className="ui-btn-row-danger"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
