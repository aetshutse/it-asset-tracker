import { useState } from 'react';
import type { FormEvent } from 'react';
import { assetApi, getApiErrorMessage, isNetworkError } from '../api/client';
import { ASSET_STATUSES } from '../types/api';
import type { AssetRequest, AssetResponse, AssetStatus } from '../types/api';
import { ConfirmDialog } from './ConfirmDialog';
import {
  LaptopIcon,
  PlusIcon,
  SearchIcon,
} from './Icons';
import { Modal } from './Modal';

interface AssetManagerProps {
  assets: AssetResponse[];
  loading: boolean;
  externalToast?: string | null;
  onClearExternalToast?: () => void;
  onOpenCheckout: (preselectedAssetId?: string) => void;
  onDataChanged: () => Promise<void>;
  onNetworkFailure: (message: string) => void;
}

const DEVICE_TYPE_SUGGESTIONS = [
  'Laptop',
  'Desktop',
  'Monitor',
  'Docking Station',
  'Mobile Phone',
  'Tablet',
  'Network Switch',
  'Peripheral',
];

const STATUS_LABELS: Record<AssetStatus, string> = {
  AVAILABLE: 'Available',
  IN_USE: 'In use',
  MAINTENANCE: 'Maintenance',
  RETIRED: 'Retired',
};

const STATUS_TONE_STYLES: Record<AssetStatus, string> = {
  AVAILABLE:
    'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]',
  IN_USE:
    'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
  MAINTENANCE:
    'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  RETIRED:
    'border-[var(--border-muted)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
};

const MANUAL_ASSET_STATUSES = ASSET_STATUSES.filter(
  (status) => status !== 'IN_USE',
);

interface AssetFormState {
  assetTag: string;
  deviceType: string;
  modelName: string;
  serialNumber: string;
  status: AssetStatus;
  notes: string;
}

const INITIAL_FORM: AssetFormState = {
  assetTag: '',
  deviceType: '',
  modelName: '',
  serialNumber: '',
  status: 'AVAILABLE',
  notes: '',
};

export function AssetManager({
  assets,
  loading,
  externalToast,
  onClearExternalToast,
  onOpenCheckout,
  onDataChanged,
  onNetworkFailure,
}: AssetManagerProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<AssetResponse | null>(null);
  const [form, setForm] = useState<AssetFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'ALL' | AssetStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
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

  function openNewModal() {
    setEditingAsset(null);
    setForm(INITIAL_FORM);
    setFormError(null);
    setIsModalOpen(true);
  }

  function openEditModal(asset: AssetResponse) {
    setEditingAsset(asset);
    setForm({
      assetTag: asset.assetTag,
      deviceType: asset.deviceType,
      modelName: asset.modelName,
      serialNumber: asset.serialNumber ?? '',
      status: asset.status,
      notes: asset.notes ?? '',
    });
    setFormError(null);
    setIsModalOpen(true);
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingAsset(null);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    onClearExternalToast?.();
    setSubmitting(true);

    const payload: AssetRequest = {
      assetTag: form.assetTag.trim(),
      deviceType: form.deviceType.trim(),
      modelName: form.modelName.trim(),
      serialNumber: form.serialNumber.trim() || null,
      status: form.status,
      notes: form.notes.trim() || null,
    };

    try {
      if (editingAsset) {
        const updated = await assetApi.update(editingAsset.id, payload);
        setSuccessMessage(`Saved changes to ${updated.assetTag}.`);
      } else {
        const created = await assetApi.create(payload);
        setSuccessMessage(`Added ${created.modelName} (${created.assetTag}).`);
      }
      closeModal();
      await onDataChanged();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Could not save the asset.');
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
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
      {/* Add / Edit Asset Modal */}
      <Modal
        open={isModalOpen}
        title={editingAsset ? 'Edit asset' : 'New hardware asset'}
        subtitle={
          editingAsset
            ? `Updating details for ${editingAsset.assetTag}.`
            : 'Register a device in inventory. New devices start as Available, Maintenance, or Retired.'
        }
        busy={submitting}
        maxWidthClass="max-w-xl"
        onClose={closeModal}
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-[10px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-[14px] text-[var(--status-danger)]"
          >
            {formError}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <div>
            <label htmlFor="asset-tag" className="ui-label">
              Asset tag <span className="text-[var(--status-danger)]">*</span>
            </label>
            <input
              id="asset-tag"
              type="text"
              required
              maxLength={50}
              placeholder="e.g. IT-LAP-001"
              value={form.assetTag}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, assetTag: e.target.value }))
              }
              className="ui-input"
            />
          </div>

          <div>
            <label htmlFor="device-type" className="ui-label">
              Device type <span className="text-[var(--status-danger)]">*</span>
            </label>
            <input
              id="device-type"
              type="text"
              list="device-type-options"
              required
              maxLength={50}
              placeholder="e.g. Laptop"
              value={form.deviceType}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, deviceType: e.target.value }))
              }
              className="ui-input"
            />
            <datalist id="device-type-options">
              {DEVICE_TYPE_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="model-name" className="ui-label">
              Model name <span className="text-[var(--status-danger)]">*</span>
            </label>
            <input
              id="model-name"
              type="text"
              required
              maxLength={100}
              placeholder="e.g. Dell Latitude 5440"
              value={form.modelName}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, modelName: e.target.value }))
              }
              className="ui-input"
            />
          </div>

          <div>
            <label htmlFor="serial-number" className="ui-label">
              Serial number
            </label>
            <input
              id="serial-number"
              type="text"
              maxLength={100}
              placeholder="Optional manufacturer S/N"
              value={form.serialNumber}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, serialNumber: e.target.value }))
              }
              className="ui-input"
            />
          </div>

          {editingAsset?.status === 'IN_USE' ? (
            <div>
              <p className="ui-label">Lifecycle status</p>
              <div className="flex flex-col items-start gap-1">
                <span
                  className={`inline-flex h-11 items-center rounded-[10px] border px-3 text-[14px] font-semibold ${STATUS_TONE_STYLES.IN_USE}`}
                >
                  In use
                </span>
                <span className="text-[13px] leading-5 text-[var(--text-secondary)]">
                  Return via Custody to change status.
                </span>
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="asset-status" className="ui-label">
                Lifecycle status
              </label>
              <select
                id="asset-status"
                value={form.status}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    status: e.target.value as AssetStatus,
                  }))
                }
                className="ui-input"
              >
                {MANUAL_ASSET_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
              {!editingAsset && (
                <p className="mt-1 text-[13px] leading-5 text-[var(--text-secondary)]">
                  Use Custody checkout to assign an employee and mark it in use.
                </p>
              )}
            </div>
          )}

          <div className="sm:col-span-2">
            <label htmlFor="asset-notes" className="ui-label">
              Notes
            </label>
            <input
              id="asset-notes"
              type="text"
              maxLength={2000}
              placeholder="Optional condition, charger, or warranty details"
              value={form.notes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, notes: e.target.value }))
              }
              className="ui-input"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={closeModal}
              className="ui-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="ui-btn-primary"
            >
              {submitting
                ? 'Saving...'
                : editingAsset
                  ? 'Save changes'
                  : 'Add asset'}
            </button>
          </div>
        </form>
      </Modal>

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
            All Assets
          </h1>
          <p className="mt-1 text-[15px] leading-[1.55] text-[var(--text-secondary)]">
            Track hardware availability, assigned custodians, and lifecycle
            states.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openNewModal}
            className="ui-btn-primary flex-1 sm:flex-initial"
          >
            <PlusIcon className="h-4 w-4" />
            <span>New Asset</span>
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-4 rounded-[12px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3.5 text-[14px] leading-[1.5] text-[var(--status-danger)]"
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
        <div className="flex items-start justify-between gap-4 rounded-[12px] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3.5 text-[14px] leading-[1.5] text-[var(--status-success)]">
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
                <div className="h-5 w-24 rounded-[6px] bg-[var(--bg-subtle)]" />
                <div className="h-5 w-48 rounded-[6px] bg-[var(--bg-subtle)]" />
                <div className="hidden h-5 w-28 rounded-[6px] bg-[var(--bg-subtle)] sm:block" />
                <div className="h-8 w-28 rounded-[8px] bg-[var(--bg-subtle)]" />
              </div>
            ))}
          </div>
        ) : filteredAssets.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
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
            <div className="mt-5">
              {assets.length === 0 ? (
                <button
                  type="button"
                  onClick={openNewModal}
                  className="ui-btn-primary"
                >
                  <PlusIcon className="h-4 w-4" />
                  <span>New Asset</span>
                </button>
              ) : (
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
              )}
            </div>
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
                            className={`inline-flex h-11 items-center rounded-[9px] border px-3 text-[13px] font-semibold ${STATUS_TONE_STYLES.IN_USE}`}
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
                          className={`h-11 shrink-0 rounded-[9px] border px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-50 ${STATUS_TONE_STYLES[asset.status]}`}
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
                        onClick={() => openEditModal(asset)}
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
                            <span className="inline-flex max-w-full items-center truncate rounded-[7px] bg-[var(--accent-soft)] px-2.5 py-1 text-[13px] font-semibold text-[var(--status-info)]">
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
                                className={`inline-flex h-8 items-center rounded-[8px] border px-2.5 text-[13px] font-semibold ${STATUS_TONE_STYLES.IN_USE}`}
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
                              className={`h-8.5 rounded-[8px] border px-2.5 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-50 ${STATUS_TONE_STYLES[asset.status]}`}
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
                              onClick={() => openEditModal(asset)}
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
