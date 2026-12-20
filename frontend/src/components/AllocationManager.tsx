import { useState } from 'react';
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

interface AllocationManagerProps {
  allocations: AllocationResponse[];
  assets: AssetResponse[];
  employees: EmployeeResponse[];
  loading: boolean;
  onDataChanged: () => Promise<void>;
  onNetworkFailure: (message: string) => void;
}

/**
 * Formats today's date in Africa/Johannesburg (SAST, UTC+2) as YYYY-MM-DD
 * so checkouts and returns never suffer from UTC midnight off-by-one shifts.
 */
function getTodaySastIsoDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function AllocationManager({
  allocations,
  assets,
  employees,
  loading,
  onDataChanged,
  onNetworkFailure,
}: AllocationManagerProps) {
  const availableAssets = assets.filter((a) => a.status === 'AVAILABLE');

  const [assetId, setAssetId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [checkoutDate, setCheckoutDate] = useState<string>(() =>
    getTodaySastIsoDate(),
  );
  const [notes, setNotes] = useState('');

  const [viewFilter, setViewFilter] = useState<'ACTIVE' | 'ALL'>('ACTIVE');
  const [submitting, setSubmitting] = useState(false);
  const [returningId, setReturningId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const activeCount = allocations.filter((a) => a.returnDate === null).length;
  const visibleAllocations =
    viewFilter === 'ACTIVE'
      ? allocations.filter((a) => a.returnDate === null)
      : allocations;

  async function handleCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assetId || !employeeId) {
      setErrorMessage('Please select both an available asset and an employee.');
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      const created = await allocationApi.checkout({
        assetId,
        employeeId,
        checkoutDate,
        notes: notes.trim() || null,
      });
      setSuccessMessage(
        `Checked out ${created.assetTag} to ${created.employeeName}.`,
      );
      setAssetId('');
      setEmployeeId('');
      setCheckoutDate(getTodaySastIsoDate());
      setNotes('');
      await onDataChanged();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to check out asset');
      setErrorMessage(msg);
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOneClickReturn(allocation: AllocationResponse) {
    setErrorMessage(null);
    setSuccessMessage(null);
    setReturningId(allocation.id);

    try {
      const returned = await allocationApi.returnAsset(allocation.id, {
        returnDate: getTodaySastIsoDate(),
      });
      setSuccessMessage(
        `Returned ${returned.assetTag} from ${returned.employeeName} (${returned.returnDate}).`,
      );
      await onDataChanged();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to return asset');
      setErrorMessage(msg);
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      }
    } finally {
      setReturningId(null);
    }
  }

  const canCheckout = availableAssets.length > 0 && employees.length > 0;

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

      {/* Checkout Form Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Check Out Asset
          </h2>
          <p className="text-xs text-slate-500">
            Atomically assigns an Available asset to an employee and marks the
            hardware In Use. Date defaults to local SAST (Africa/Johannesburg).
          </p>
        </div>

        {!canCheckout && !loading && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            {availableAssets.length === 0 && employees.length === 0
              ? 'Add at least one employee and one Available asset before recording a checkout.'
              : availableAssets.length === 0
                ? 'No assets are currently AVAILABLE for checkout.'
                : 'Register at least one employee in the Employees tab before checking out hardware.'}
          </div>
        )}

        <form
          onSubmit={handleCheckout}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label
              htmlFor="checkout-asset"
              className="block text-xs font-medium text-slate-700"
            >
              Available Asset <span className="text-red-600">*</span>
            </label>
            <select
              id="checkout-asset"
              required
              value={assetId}
              onChange={(e) => setAssetId(e.target.value)}
              disabled={!canCheckout || submitting}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none disabled:bg-slate-100"
            >
              <option value="">Select asset...</option>
              {availableAssets.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.assetTag} — {asset.modelName} ({asset.deviceType})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="checkout-employee"
              className="block text-xs font-medium text-slate-700"
            >
              Employee <span className="text-red-600">*</span>
            </label>
            <select
              id="checkout-employee"
              required
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              disabled={!canCheckout || submitting}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none disabled:bg-slate-100"
            >
              <option value="">Select employee...</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName}
                  {emp.department ? ` (${emp.department})` : ''} — {emp.email}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="checkout-date"
              className="block text-xs font-medium text-slate-700"
            >
              Checkout Date (SAST) <span className="text-red-600">*</span>
            </label>
            <input
              id="checkout-date"
              type="date"
              required
              value={checkoutDate}
              onChange={(e) => setCheckoutDate(e.target.value)}
              disabled={!canCheckout || submitting}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="checkout-notes"
              className="block text-xs font-medium text-slate-700"
            >
              Allocation Notes
            </label>
            <input
              id="checkout-notes"
              type="text"
              maxLength={255}
              placeholder="Optional issue ticket or location"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={!canCheckout || submitting}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-1">
            <button
              type="submit"
              disabled={!canCheckout || submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Checking Out...' : 'Check Out Asset'}
            </button>
          </div>
        </form>
      </section>

      {/* Active / History Table */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Custody &amp; Allocation Log
            </h3>
            <p className="text-xs text-slate-500">
              One-click Return records today&apos;s SAST return date and
              restores the asset to Available.
            </p>
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewFilter('ACTIVE')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                viewFilter === 'ACTIVE'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active Checkouts ({activeCount})
            </button>
            <button
              type="button"
              onClick={() => setViewFilter('ALL')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                viewFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Full History ({allocations.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Asset</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Checkout Date</th>
                <th className="px-4 py-3">Status / Return Date</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading && allocations.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    Loading allocations...
                  </td>
                </tr>
              ) : visibleAllocations.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    {viewFilter === 'ACTIVE'
                      ? 'No active checkouts right now.'
                      : 'No allocation history recorded yet.'}
                  </td>
                </tr>
              ) : (
                visibleAllocations.map((alloc) => {
                  const isActive = alloc.returnDate === null;
                  const isReturning = returningId === alloc.id;
                  return (
                    <tr key={alloc.id} className="hover:bg-slate-50/75">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {alloc.assetTag}
                        </div>
                        <div className="text-xs text-slate-500">
                          {alloc.assetModelName}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {alloc.employeeName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {alloc.employeeEmail}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs whitespace-nowrap text-slate-700">
                        {alloc.checkoutDate}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isActive ? (
                          <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-blue-600/20 ring-inset">
                            Active (In Use)
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                            Returned {alloc.returnDate}
                          </span>
                        )}
                      </td>
                      <td
                        className="max-w-xs truncate px-4 py-3 text-xs text-slate-600"
                        title={alloc.notes ?? undefined}
                      >
                        {alloc.notes ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {isActive ? (
                          <button
                            type="button"
                            disabled={isReturning}
                            onClick={() => void handleOneClickReturn(alloc)}
                            className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow-xs hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isReturning ? 'Returning...' : 'Return'}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Completed
                          </span>
                        )}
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
