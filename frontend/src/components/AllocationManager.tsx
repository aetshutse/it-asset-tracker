import { useState } from 'react';
import {
  allocationApi,
  getApiErrorMessage,
  isNetworkError,
} from '../api/client';
import type { AllocationResponse } from '../types/api';
import { getTodaySastIsoDate } from '../utils/date';
import { CustodyIcon, PlusIcon, SearchIcon } from './Icons';

interface AllocationManagerProps {
  allocations: AllocationResponse[];
  loading: boolean;
  externalToast?: string | null;
  onClearExternalToast?: () => void;
  onOpenCheckout: () => void;
  onDataChanged: () => Promise<void>;
  onNetworkFailure: (message: string) => void;
}

export function AllocationManager({
  allocations,
  loading,
  externalToast,
  onClearExternalToast,
  onOpenCheckout,
  onDataChanged,
  onNetworkFailure,
}: AllocationManagerProps) {
  const [viewFilter, setViewFilter] = useState<'ACTIVE' | 'ALL'>('ACTIVE');
  const [searchQuery, setSearchQuery] = useState('');
  const [returningId, setReturningId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const activeCount = allocations.filter((a) => a.returnDate === null).length;

  const visibleAllocations = allocations.filter((alloc) => {
    if (viewFilter === 'ACTIVE' && alloc.returnDate !== null) {
      return false;
    }
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return true;
    }
    return (
      alloc.assetTag.toLowerCase().includes(query) ||
      alloc.assetModelName.toLowerCase().includes(query) ||
      alloc.employeeName.toLowerCase().includes(query) ||
      alloc.employeeEmail.toLowerCase().includes(query) ||
      (alloc.notes?.toLowerCase().includes(query) ?? false)
    );
  });

  async function handleOneClickReturn(allocation: AllocationResponse) {
    setErrorMessage(null);
    setSuccessMessage(null);
    onClearExternalToast?.();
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
      const msg = getApiErrorMessage(err, 'Could not return asset.');
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      } else {
        setErrorMessage(msg);
      }
    } finally {
      setReturningId(null);
    }
  }

  const activeToast = externalToast ?? successMessage;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] leading-[1.2] font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
            Custody &amp; Checkouts
          </h1>
          <p className="mt-1 text-[15px] leading-[1.55] text-[var(--text-secondary)]">
            Issue available devices to employees and process one-click SAST
            returns.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCheckout}
          className="ui-btn-primary w-full sm:w-auto"
        >
          <PlusIcon className="h-4 w-4" />
          <span>Check out asset</span>
        </button>
      </div>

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

      {/* Filter Row: Search + Segmented View Switcher */}
      <section
        aria-label="Filter allocations"
        className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="w-full sm:max-w-sm">
          <label htmlFor="filter-allocations-search" className="ui-label">
            Filter by asset or custodian
          </label>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              id="filter-allocations-search"
              type="search"
              placeholder="Search tag, model, or employee..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="ui-input pl-10"
            />
          </div>
        </div>

        {/* Capitec-Style Clean Pill Switcher */}
        <div
          role="group"
          aria-label="Allocation view mode"
          className="inline-flex w-full rounded-[11px] border border-[var(--accent-border)] bg-[var(--accent-soft)] p-1 sm:w-auto"
        >
          <button
            type="button"
            onClick={() => setViewFilter('ACTIVE')}
            className={`inline-flex h-9.5 flex-1 items-center justify-center gap-1.5 rounded-[8px] px-4 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] sm:flex-initial ${
              viewFilter === 'ACTIVE'
                ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-2xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>Active checkouts</span>
            <span className="tabular-nums">({activeCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewFilter('ALL')}
            className={`inline-flex h-9.5 flex-1 items-center justify-center gap-1.5 rounded-[8px] px-4 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] sm:flex-initial ${
              viewFilter === 'ALL'
                ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-2xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>All history</span>
            <span className="tabular-nums">({allocations.length})</span>
          </button>
        </div>
      </section>

      {/* Custody List */}
      <section className="ui-card overflow-hidden">
        {loading && allocations.length === 0 ? (
          <div className="divide-y divide-[var(--border-subtle)] p-5">
            {[0, 1].map((row) => (
              <div
                key={row}
                className="flex animate-pulse items-center justify-between gap-4 py-4"
              >
                <div className="h-5 w-36 rounded-[6px] bg-[var(--bg-subtle)]" />
                <div className="h-5 w-44 rounded-[6px] bg-[var(--bg-subtle)]" />
                <div className="hidden h-5 w-24 rounded-[6px] bg-[var(--bg-subtle)] sm:block" />
                <div className="h-8 w-24 rounded-[8px] bg-[var(--bg-subtle)]" />
              </div>
            ))}
          </div>
        ) : visibleAllocations.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <CustodyIcon className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-[17px] font-bold text-[var(--text-primary)]">
              {searchQuery.trim()
                ? 'No matching custody records'
                : viewFilter === 'ACTIVE'
                  ? 'No active checkouts right now'
                  : 'No custody history yet'}
            </h3>
            <p className="mt-1.5 max-w-md text-[15px] leading-[1.55] text-[var(--text-secondary)]">
              {searchQuery.trim()
                ? 'Try clearing your search filter to view all allocations.'
                : viewFilter === 'ACTIVE'
                  ? 'Every device in your fleet is currently unassigned or in maintenance.'
                  : 'Check out an available device to an employee to start building your custody audit trail.'}
            </p>
            <div className="mt-5">
              {searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="ui-btn-secondary"
                >
                  Clear search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenCheckout}
                  className="ui-btn-primary"
                >
                  <PlusIcon className="h-4 w-4" />
                  <span>Check out asset</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards (< 768px) */}
            <div className="divide-y divide-[var(--border-subtle)] md:hidden">
              {visibleAllocations.map((alloc) => {
                const isActive = alloc.returnDate === null;
                const isReturning = returningId === alloc.id;
                return (
                  <article key={alloc.id} className="space-y-3.5 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="ui-tag">{alloc.assetTag}</span>
                        <h3 className="mt-2 truncate text-[16px] font-bold text-[var(--text-primary)]">
                          {alloc.assetModelName}
                        </h3>
                      </div>
                      {isActive ? (
                        <span className="shrink-0 rounded-[7px] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2.5 py-1 text-[12px] font-semibold text-[var(--status-info)]">
                          In custody
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-[7px] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] font-medium text-[var(--text-secondary)] tabular-nums">
                          Returned {alloc.returnDate}
                        </span>
                      )}
                    </div>

                    <div className="text-[14px] text-[var(--text-secondary)]">
                      <p className="truncate font-semibold text-[var(--text-primary)]">
                        {alloc.employeeName}
                      </p>
                      <p className="truncate text-[13px]">
                        {alloc.employeeEmail}
                      </p>
                      <p className="mt-1 text-[13px] tabular-nums">
                        Checked out: {alloc.checkoutDate}
                      </p>
                    </div>

                    {alloc.notes && (
                      <p className="line-clamp-2 text-[14px] text-[var(--text-secondary)]">
                        {alloc.notes}
                      </p>
                    )}

                    {isActive && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={isReturning}
                          onClick={() => void handleOneClickReturn(alloc)}
                          className="inline-flex h-11 w-full items-center justify-center rounded-[10px] bg-[var(--status-success-solid)] px-4 text-[14px] font-semibold text-white transition-colors duration-150 ease-out hover:bg-[var(--status-success)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-success)] disabled:opacity-50"
                        >
                          {isReturning ? 'Returning...' : 'Return asset'}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Desktop & Tablet Table (>= 768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-[var(--border-subtle)] text-left">
                <thead className="bg-[var(--bg-subtle)]/75">
                  <tr className="text-[13px] font-semibold text-[var(--text-secondary)]">
                    <th className="px-5 py-3.5">Asset</th>
                    <th className="px-5 py-3.5">Custodian</th>
                    <th className="px-5 py-3.5">Checkout date</th>
                    <th className="px-5 py-3.5">Status / return date</th>
                    <th className="px-5 py-3.5">Notes</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)] text-[14px]">
                  {visibleAllocations.map((alloc) => {
                    const isActive = alloc.returnDate === null;
                    const isReturning = returningId === alloc.id;
                    return (
                      <tr
                        key={alloc.id}
                        className="transition-colors duration-150 ease-out hover:bg-[var(--bg-subtle)]/45"
                      >
                        <td className="max-w-[210px] px-5 py-4">
                          <span className="ui-tag">{alloc.assetTag}</span>
                          <div className="mt-1 truncate text-[13px] font-medium text-[var(--text-secondary)]">
                            {alloc.assetModelName}
                          </div>
                        </td>
                        <td className="max-w-[220px] px-5 py-4">
                          <div className="truncate font-semibold text-[var(--text-primary)]">
                            {alloc.employeeName}
                          </div>
                          <div className="truncate text-[13px] text-[var(--text-secondary)]">
                            {alloc.employeeEmail}
                          </div>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-[var(--text-primary)] tabular-nums">
                          {alloc.checkoutDate}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {isActive ? (
                            <span className="inline-flex items-center rounded-[7px] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2.5 py-1 text-[13px] font-semibold text-[var(--status-info)]">
                              In custody
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-[7px] bg-[var(--bg-subtle)] px-2.5 py-1 text-[13px] font-medium text-[var(--text-secondary)] tabular-nums">
                              Returned {alloc.returnDate}
                            </span>
                          )}
                        </td>
                        <td
                          className="max-w-[220px] truncate px-5 py-4 text-[var(--text-secondary)]"
                          title={alloc.notes ?? undefined}
                        >
                          {alloc.notes ?? (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          {isActive ? (
                            <button
                              type="button"
                              disabled={isReturning}
                              onClick={() => void handleOneClickReturn(alloc)}
                              className="inline-flex min-h-8.5 items-center justify-center rounded-[8px] bg-[var(--status-success-solid)] px-3.5 text-[13px] font-semibold text-white transition-colors duration-150 ease-out hover:bg-[var(--status-success)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-success)] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {isReturning ? 'Returning...' : 'Return asset'}
                            </button>
                          ) : (
                            <span className="text-[13px] text-[var(--text-muted)]">
                              Completed
                            </span>
                          )}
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
