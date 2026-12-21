import { useState } from 'react';
import {
  employeeApi,
  getApiErrorMessage,
  isNetworkError,
} from '../../api/client';
import type {
  AssetResponse,
  EmployeeResponse,
} from '../../types/api';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PlusIcon, SearchIcon, UsersIcon } from '../../components/ui/Icons';
import { EmployeeFormModal } from './EmployeeFormModal';

interface EmployeesPageProps {
  employees: EmployeeResponse[];
  assets: AssetResponse[];
  loading: boolean;
  onDataChanged: () => Promise<void>;
  onNetworkFailure: (message: string) => void;
}

export function EmployeesPage({
  employees,
  assets,
  loading,
  onDataChanged,
  onNetworkFailure,
}: EmployeesPageProps) {
  const [employeeFormOpen, setEmployeeFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] =
    useState<EmployeeResponse | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [employeeToDelete, setEmployeeToDelete] =
    useState<EmployeeResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Count active assigned devices per employee for quick operational context
  const activeDeviceCountByEmployee = new Map<string, number>();
  for (const asset of assets) {
    if (asset.assignedEmployeeId) {
      activeDeviceCountByEmployee.set(
        asset.assignedEmployeeId,
        (activeDeviceCountByEmployee.get(asset.assignedEmployeeId) ?? 0) + 1,
      );
    }
  }

  const filteredEmployees = employees.filter((emp) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return true;
    }
    return (
      emp.fullName.toLowerCase().includes(query) ||
      emp.email.toLowerCase().includes(query) ||
      (emp.department?.toLowerCase().includes(query) ?? false)
    );
  });

  function openNewEmployeeForm() {
    setEditingEmployee(null);
    setEmployeeFormOpen(true);
  }

  function openEditEmployeeForm(employee: EmployeeResponse) {
    setEditingEmployee(employee);
    setEmployeeFormOpen(true);
  }

  function closeEmployeeForm() {
    setEmployeeFormOpen(false);
    setEditingEmployee(null);
  }

  function clearEmployeeMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  async function confirmDelete() {
    if (!employeeToDelete) {
      return;
    }
    setErrorMessage(null);
    setSuccessMessage(null);
    setDeletingId(employeeToDelete.id);

    try {
      await employeeApi.remove(employeeToDelete.id);
      setSuccessMessage(`Removed ${employeeToDelete.fullName}.`);
      setEmployeeToDelete(null);
      await onDataChanged();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Could not delete employee.');
      setEmployeeToDelete(null);
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      } else {
        setErrorMessage(msg);
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <EmployeeFormModal
        open={employeeFormOpen}
        employee={editingEmployee}
        onClose={closeEmployeeForm}
        onMutationStart={clearEmployeeMessages}
        onSuccess={setSuccessMessage}
        onDataChanged={onDataChanged}
      />

      <ConfirmDialog
        open={employeeToDelete !== null}
        title={
          employeeToDelete
            ? `Delete ${employeeToDelete.fullName}?`
            : 'Delete employee?'
        }
        description={
          employeeToDelete
            ? `This permanently removes ${employeeToDelete.fullName} (${employeeToDelete.email}) from the directory. Employees with hardware custody records cannot be deleted.`
            : ''
        }
        confirmLabel="Delete employee"
        busy={employeeToDelete !== null && deletingId === employeeToDelete.id}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setEmployeeToDelete(null)}
      />

      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] leading-[1.2] font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
            Employees
          </h1>
          <p className="mt-1 text-[15px] leading-[1.55] text-[var(--text-secondary)]">
            Manage your team directory and view active hardware assignments per
            person.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewEmployeeForm}
          className="ui-btn-primary w-full sm:w-auto"
        >
          <PlusIcon className="h-4 w-4" />
          <span>New employee</span>
        </button>
      </div>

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

      {successMessage && (
        <div className="flex items-start justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3.5 text-[14px] leading-[1.5] text-[var(--status-success)]">
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="inline-flex min-h-11 shrink-0 items-center justify-center px-2 font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-[var(--status-success)] sm:min-h-10"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Row */}
      <section aria-label="Filter employees" className="max-w-sm">
        <label htmlFor="filter-employee-search" className="ui-label">
          Filter by name, email, or department
        </label>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            id="filter-employee-search"
            type="search"
            placeholder="Search directory..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="ui-input pl-10"
          />
        </div>
      </section>

      {/* Directory Card */}
      <section className="ui-card overflow-hidden">
        {loading && employees.length === 0 ? (
          <div className="divide-y divide-[var(--border-subtle)] p-5">
            {[0, 1].map((row) => (
              <div
                key={row}
                className="flex animate-pulse items-center justify-between gap-4 py-4"
              >
                <div className="h-5 w-36 rounded-[var(--radius-control)] bg-[var(--bg-subtle)]" />
                <div className="hidden h-5 w-28 rounded-[var(--radius-control)] bg-[var(--bg-subtle)] sm:block" />
                <div className="h-5 w-48 rounded-[var(--radius-control)] bg-[var(--bg-subtle)]" />
                <div className="h-8 w-24 rounded-[var(--radius-control)] bg-[var(--bg-subtle)]" />
              </div>
            ))}
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <UsersIcon className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-[17px] font-bold text-[var(--text-primary)]">
              {employees.length === 0
                ? 'No employees added yet'
                : 'No matching employees'}
            </h3>
            <p className="mt-1.5 max-w-md text-[15px] leading-[1.55] text-[var(--text-secondary)]">
              {employees.length === 0
                ? 'Register your team members so you can assign laptops and track hardware custody.'
                : 'No directory entries match your search terms.'}
            </p>
            {employees.length > 0 && (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="ui-btn-secondary"
                >
                  Clear search
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards (< 768px) */}
            <div className="divide-y divide-[var(--border-subtle)] md:hidden">
              {filteredEmployees.map((emp) => {
                const isDeleting = deletingId === emp.id;
                const activeDevices =
                  activeDeviceCountByEmployee.get(emp.id) ?? 0;
                return (
                  <article key={emp.id} className="space-y-3.5 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-[16px] font-bold text-[var(--text-primary)]">
                          {emp.fullName}
                        </h3>
                        <p className="truncate text-[14px] text-[var(--text-secondary)]">
                          {emp.email}
                        </p>
                        {emp.department && (
                          <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                            {emp.department}
                          </p>
                        )}
                      </div>

                      {activeDevices > 0 && (
                        <span className="shrink-0 rounded-[var(--radius-control)] bg-[var(--accent-soft)] px-2.5 py-1 text-[12px] font-semibold text-[var(--status-info)] tabular-nums">
                          {activeDevices}{' '}
                          {activeDevices === 1 ? 'device' : 'devices'}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => openEditEmployeeForm(emp)}
                        className="ui-btn-row flex-1"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setEmployeeToDelete(emp)}
                        className="ui-btn-row-danger flex-1"
                      >
                        {isDeleting ? 'Deleting...' : 'Delete'}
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
                    <th className="px-5 py-3.5">Full name</th>
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5">Email</th>
                    <th className="px-5 py-3.5">Assigned hardware</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)] text-[14px]">
                  {filteredEmployees.map((emp) => {
                    const isDeleting = deletingId === emp.id;
                    const activeDevices =
                      activeDeviceCountByEmployee.get(emp.id) ?? 0;
                    return (
                      <tr
                        key={emp.id}
                        className="transition-colors duration-150 ease-out hover:bg-[var(--bg-subtle)]/45"
                      >
                        <td className="max-w-[220px] truncate px-5 py-4 font-semibold text-[var(--text-primary)]">
                          {emp.fullName}
                        </td>
                        <td className="max-w-[180px] truncate px-5 py-4 text-[var(--text-secondary)]">
                          {emp.department ?? (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                        <td className="max-w-[250px] truncate px-5 py-4 text-[var(--text-primary)]">
                          {emp.email}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {activeDevices > 0 ? (
                            <span className="inline-flex items-center rounded-[var(--radius-control)] bg-[var(--accent-soft)] px-2.5 py-1 text-[13px] font-semibold text-[var(--status-info)] tabular-nums">
                              {activeDevices}{' '}
                              {activeDevices === 1 ? 'device' : 'devices'}
                            </span>
                          ) : (
                            <span className="text-[var(--text-muted)]">
                              None
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => openEditEmployeeForm(emp)}
                              className="ui-btn-row"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setEmployeeToDelete(emp)}
                              className="ui-btn-row-danger"
                            >
                              {isDeleting ? 'Deleting...' : 'Delete'}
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
