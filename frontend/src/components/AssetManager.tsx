import { useState } from 'react';
import type { FormEvent } from 'react';
import { assetApi, getApiErrorMessage, isNetworkError } from '../api/client';
import { ASSET_STATUSES } from '../types/api';
import type { AssetRequest, AssetResponse, AssetStatus } from '../types/api';

interface AssetManagerProps {
  assets: AssetResponse[];
  loading: boolean;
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
  IN_USE: 'In Use',
  MAINTENANCE: 'Maintenance',
  RETIRED: 'Retired',
};

const STATUS_SELECT_STYLES: Record<AssetStatus, string> = {
  AVAILABLE:
    'border-emerald-300 bg-emerald-50 text-emerald-800 focus:border-emerald-500 focus:ring-emerald-500',
  IN_USE:
    'border-blue-300 bg-blue-50 text-blue-800 focus:border-blue-500 focus:ring-blue-500',
  MAINTENANCE:
    'border-amber-300 bg-amber-50 text-amber-800 focus:border-amber-500 focus:ring-amber-500',
  RETIRED:
    'border-slate-300 bg-slate-100 text-slate-700 focus:border-slate-500 focus:ring-slate-500',
};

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
  onDataChanged,
  onNetworkFailure,
}: AssetManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AssetFormState>(INITIAL_FORM);
  const [statusFilter, setStatusFilter] = useState<'ALL' | AssetStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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

  function resetForm() {
    setEditingId(null);
    setForm(INITIAL_FORM);
  }

  function startEdit(asset: AssetResponse) {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingId(asset.id);
    setForm({
      assetTag: asset.assetTag,
      deviceType: asset.deviceType,
      modelName: asset.modelName,
      serialNumber: asset.serialNumber ?? '',
      status: asset.status,
      notes: asset.notes ?? '',
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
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
      if (editingId) {
        const updated = await assetApi.update(editingId, payload);
        setSuccessMessage(`Updated asset ${updated.assetTag}.`);
      } else {
        const created = await assetApi.create(payload);
        setSuccessMessage(`Created asset ${created.assetTag}.`);
      }
      resetForm();
      await onDataChanged();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to save asset');
      setErrorMessage(msg);
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      }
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
    setBusyAssetId(asset.id);

    try {
      const updated = await assetApi.updateStatus(asset.id, nextStatus);
      setSuccessMessage(
        `Status for ${updated.assetTag} updated to ${STATUS_LABELS[updated.status]}.`,
      );
      if (editingId === asset.id) {
        setForm((prev) => ({ ...prev, status: updated.status }));
      }
      await onDataChanged();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to update asset status');
      setErrorMessage(msg);
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      }
    } finally {
      setBusyAssetId(null);
    }
  }

  async function handleDelete(asset: AssetResponse) {
    const confirmed = window.confirm(
      `Delete asset "${asset.assetTag}" (${asset.modelName})? This cannot be undone.`,
    );
    if (!confirmed) {
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyAssetId(asset.id);

    try {
      await assetApi.remove(asset.id);
      if (editingId === asset.id) {
        resetForm();
      }
      setSuccessMessage(`Deleted asset ${asset.assetTag}.`);
      await onDataChanged();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to delete asset');
      setErrorMessage(msg);
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      }
    } finally {
      setBusyAssetId(null);
    }
  }

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="font-medium text-red-700 hover:text-red-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start justify-between gap-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="font-medium text-emerald-700 hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Add / Edit Asset Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit Asset' : 'Register New Asset'}
            </h2>
            <p className="text-xs text-slate-500">
              {editingId
                ? 'Update hardware metadata or notes for the selected asset.'
                : 'New hardware starts as Available (or Maintenance/Retired). Assign to employees via Allocations.'}
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div>
            <label
              htmlFor="asset-tag"
              className="block text-xs font-medium text-slate-700"
            >
              Asset Tag <span className="text-red-600">*</span>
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
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="device-type"
              className="block text-xs font-medium text-slate-700"
            >
              Device Type <span className="text-red-600">*</span>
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
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
            <datalist id="device-type-options">
              {DEVICE_TYPE_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="model-name"
              className="block text-xs font-medium text-slate-700"
            >
              Model Name <span className="text-red-600">*</span>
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
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="serial-number"
              className="block text-xs font-medium text-slate-700"
            >
              Serial Number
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
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="asset-status"
              className="block text-xs font-medium text-slate-700"
            >
              Lifecycle Status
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
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            >
              {ASSET_STATUSES.map((st) => (
                <option
                  key={st}
                  value={st}
                  disabled={!editingId && st === 'IN_USE'}
                >
                  {STATUS_LABELS[st]}
                  {!editingId && st === 'IN_USE' ? ' (via Allocations)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="asset-notes"
              className="block text-xs font-medium text-slate-700"
            >
              Notes
            </label>
            <input
              id="asset-notes"
              type="text"
              maxLength={2000}
              placeholder="Optional condition or warranty notes"
              value={form.notes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, notes: e.target.value }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'Saving...'
                : editingId
                  ? 'Save Changes'
                  : 'Add Asset'}
            </button>
          </div>
        </form>
      </section>

      {/* Filter Bar + Assets Table */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                statusFilter === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All ({assets.length})
            </button>
            {ASSET_STATUSES.map((st) => {
              const count = assets.filter((a) => a.status === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {STATUS_LABELS[st]} ({count})
                </button>
              );
            })}
          </div>

          <div className="w-full sm:w-64">
            <input
              type="search"
              aria-label="Search assets"
              placeholder="Search tag, model, assignee..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Asset Tag</th>
                <th className="px-4 py-3">Device &amp; Model</th>
                <th className="px-4 py-3">Serial Number</th>
                <th className="px-4 py-3">Assigned To</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading && assets.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    Loading assets...
                  </td>
                </tr>
              ) : filteredAssets.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    {assets.length === 0
                      ? 'No assets registered yet. Use the form above to add your first IT asset.'
                      : 'No assets match the selected filter.'}
                  </td>
                </tr>
              ) : (
                filteredAssets.map((asset) => {
                  const isBusy = busyAssetId === asset.id;
                  return (
                    <tr key={asset.id} className="hover:bg-slate-50/75">
                      <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap text-slate-900">
                        {asset.assetTag}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {asset.modelName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {asset.deviceType}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {asset.serialNumber ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {asset.assignedEmployeeName ? (
                          <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                            {asset.assignedEmployeeName}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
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
                          className={`rounded-md border px-2.5 py-1 text-xs font-semibold focus:ring-1 focus:outline-none disabled:opacity-60 ${STATUS_SELECT_STYLES[asset.status]}`}
                        >
                          {ASSET_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td
                        className="max-w-xs truncate px-4 py-3 text-xs text-slate-600"
                        title={asset.notes ?? undefined}
                      >
                        {asset.notes ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startEdit(asset)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(asset)}
                            className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
