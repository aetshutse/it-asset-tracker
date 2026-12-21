import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  allocationApi,
  getApiErrorMessage,
  isNetworkError,
} from '../api/client';
import type {
  AllocationResponse,
  AssetResponse,
  EmployeeResponse,
} from '../types/api';
import { getTodaySastIsoDate } from '../utils/date';
import { Modal } from './Modal';

interface CheckoutModalProps {
  open: boolean;
  preselectedAssetId?: string | null;
  availableAssets: AssetResponse[];
  employees: EmployeeResponse[];
  onClose: () => void;
  onSuccess: (created: AllocationResponse) => Promise<void>;
  onNetworkFailure: (message: string) => void;
}

export function CheckoutModal({
  open,
  preselectedAssetId = null,
  availableAssets,
  employees,
  onClose,
  onSuccess,
  onNetworkFailure,
}: CheckoutModalProps) {
  const [assetId, setAssetId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [checkoutDate, setCheckoutDate] = useState(() => getTodaySastIsoDate());
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setAssetId(preselectedAssetId ?? availableAssets[0]?.id ?? '');
    setEmployeeId(employees.length === 1 ? employees[0].id : '');
    setCheckoutDate(getTodaySastIsoDate());
    setNotes('');
    setErrorMessage(null);
  }, [open, preselectedAssetId, availableAssets, employees]);

  const canCheckout = availableAssets.length > 0 && employees.length > 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assetId || !employeeId) {
      setErrorMessage('Please select both an available asset and an employee.');
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);

    try {
      const created = await allocationApi.checkout({
        assetId,
        employeeId,
        checkoutDate,
        notes: notes.trim() || null,
      });
      await onSuccess(created);
      onClose();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Could not complete checkout.');
      setErrorMessage(msg);
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Check out hardware"
      subtitle="Assigns an available device to a team member and marks it In use."
      busy={submitting}
      onClose={onClose}
    >
      {errorMessage && (
        <div
          role="alert"
          className="mb-4 rounded-[10px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-[14px] text-[var(--status-danger)]"
        >
          {errorMessage}
        </div>
      )}

      {!canCheckout ? (
        <div className="space-y-4">
          <div className="rounded-[10px] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-3.5 text-[14px] leading-[1.55] text-[var(--status-warning)]">
            {availableAssets.length === 0 && employees.length === 0
              ? 'You need at least one available asset and one employee before recording a checkout.'
              : availableAssets.length === 0
                ? 'All registered devices are currently in use, under maintenance, or retired.'
                : 'Add at least one team member in the Employees section before checking out hardware.'}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="ui-btn-secondary"
            >
              Close
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="modal-checkout-asset" className="ui-label">
              Available asset
            </label>
            <select
              id="modal-checkout-asset"
              required
              value={assetId}
              onChange={(e) => setAssetId(e.target.value)}
              disabled={submitting}
              className="ui-input"
            >
              <option value="">Choose an available device...</option>
              {availableAssets.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.assetTag} — {asset.modelName} ({asset.deviceType})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="modal-checkout-employee" className="ui-label">
              Assign to employee
            </label>
            <select
              id="modal-checkout-employee"
              required
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              disabled={submitting}
              className="ui-input"
            >
              <option value="">Choose an employee...</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName}
                  {emp.department ? ` · ${emp.department}` : ''} ({emp.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="modal-checkout-date" className="ui-label">
              Checkout date (SAST)
            </label>
            <input
              id="modal-checkout-date"
              type="date"
              required
              value={checkoutDate}
              onChange={(e) => setCheckoutDate(e.target.value)}
              disabled={submitting}
              className="ui-input tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="modal-checkout-notes" className="ui-label">
              Notes (optional)
            </label>
            <input
              id="modal-checkout-notes"
              type="text"
              maxLength={255}
              placeholder="e.g. Onboarding kit or remote office setup"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={submitting}
              className="ui-input"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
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
              {submitting ? 'Assigning...' : 'Confirm checkout'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
