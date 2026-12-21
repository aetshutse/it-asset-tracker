import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { assetApi, getApiErrorMessage } from '../../api/client';
import type { AssetRequest, AssetResponse, AssetStatus } from '../../types/api';
import { Modal } from '../../components/ui/Modal';
import {
  MANUAL_ASSET_STATUSES,
  STATUS_LABELS,
  STATUS_TONE_STYLES,
} from './assetStatus';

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

interface AssetFormState {
  assetTag: string;
  deviceType: string;
  modelName: string;
  serialNumber: string;
  status: AssetStatus;
  notes: string;
}

interface AssetFormModalProps {
  open: boolean;
  asset: AssetResponse | null;
  onClose: () => void;
  onMutationStart: () => void;
  onSuccess: (message: string) => void;
  onDataChanged: () => Promise<void>;
}

const INITIAL_FORM: AssetFormState = {
  assetTag: '',
  deviceType: '',
  modelName: '',
  serialNumber: '',
  status: 'AVAILABLE',
  notes: '',
};

export function AssetFormModal({
  open,
  asset,
  onClose,
  onMutationStart,
  onSuccess,
  onDataChanged,
}: AssetFormModalProps) {
  const [form, setForm] = useState<AssetFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm(
      asset
        ? {
            assetTag: asset.assetTag,
            deviceType: asset.deviceType,
            modelName: asset.modelName,
            serialNumber: asset.serialNumber ?? '',
            status: asset.status,
            notes: asset.notes ?? '',
          }
        : INITIAL_FORM,
    );
    setFormError(null);
  }, [open, asset]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    onMutationStart();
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
      if (asset) {
        const updated = await assetApi.update(asset.id, payload);
        onSuccess(`Saved changes to ${updated.assetTag}.`);
      } else {
        const created = await assetApi.create(payload);
        onSuccess(`Added ${created.modelName} (${created.assetTag}).`);
      }
      onClose();
      await onDataChanged();
    } catch (err: unknown) {
      setFormError(getApiErrorMessage(err, 'Could not save the asset.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title={asset ? 'Edit asset' : 'New hardware asset'}
      subtitle={
        asset
          ? `Updating details for ${asset.assetTag}.`
          : 'Register a device in inventory. New devices start as Available, Maintenance, or Retired.'
      }
      busy={submitting}
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-[var(--radius-card)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-[14px] text-[var(--status-danger)]"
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
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                assetTag: event.target.value,
              }))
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
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                deviceType: event.target.value,
              }))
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
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                modelName: event.target.value,
              }))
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
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                serialNumber: event.target.value,
              }))
            }
            className="ui-input"
          />
        </div>

        {asset?.status === 'IN_USE' ? (
          <div>
            <p className="ui-label">Lifecycle status</p>
            <div className="flex flex-col items-start gap-1">
              <span
                className={`inline-flex h-11 items-center rounded-[var(--radius-control)] border px-3 text-[14px] font-semibold ${STATUS_TONE_STYLES.IN_USE}`}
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
              onChange={(event) =>
                setForm((previous) => ({
                  ...previous,
                  status: event.target.value as AssetStatus,
                }))
              }
              className="ui-input"
            >
              {MANUAL_ASSET_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
            {!asset && (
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
            onChange={(event) =>
              setForm((previous) => ({ ...previous, notes: event.target.value }))
            }
            className="ui-input"
          />
        </div>

        <div className="flex flex-col-reverse gap-2.5 pt-2 sm:col-span-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="ui-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="ui-btn-primary"
          >
            {submitting ? 'Saving...' : asset ? 'Save changes' : 'Add asset'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
