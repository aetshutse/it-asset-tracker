import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  employeeApi,
  getApiErrorMessage,
  isNetworkError,
} from '../api/client';
import type { EmployeeRequest, EmployeeResponse } from '../types/api';

interface EmployeeManagerProps {
  employees: EmployeeResponse[];
  loading: boolean;
  onDataChanged: () => Promise<void>;
  onNetworkFailure: (message: string) => void;
}

interface EmployeeFormState {
  fullName: string;
  department: string;
  email: string;
}

const INITIAL_FORM: EmployeeFormState = {
  fullName: '',
  department: '',
  email: '',
};

export function EmployeeManager({
  employees,
  loading,
  onDataChanged,
  onNetworkFailure,
}: EmployeeManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EmployeeFormState>(INITIAL_FORM);
  const [searchQuery, setSearchQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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

  function resetForm() {
    setEditingId(null);
    setForm(INITIAL_FORM);
  }

  function startEdit(employee: EmployeeResponse) {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingId(employee.id);
    setForm({
      fullName: employee.fullName,
      department: employee.department ?? '',
      email: employee.email,
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);

    const payload: EmployeeRequest = {
      fullName: form.fullName.trim(),
      department: form.department.trim() || null,
      email: form.email.trim(),
    };

    try {
      if (editingId) {
        const updated = await employeeApi.update(editingId, payload);
        setSuccessMessage(`Updated employee ${updated.fullName}.`);
      } else {
        const created = await employeeApi.create(payload);
        setSuccessMessage(`Added employee ${created.fullName}.`);
      }
      resetForm();
      await onDataChanged();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to save employee');
      setErrorMessage(msg);
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(employee: EmployeeResponse) {
    const confirmed = window.confirm(
      `Delete employee "${employee.fullName}" (${employee.email})?`,
    );
    if (!confirmed) {
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setDeletingId(employee.id);

    try {
      await employeeApi.remove(employee.id);
      if (editingId === employee.id) {
        resetForm();
      }
      setSuccessMessage(`Deleted employee ${employee.fullName}.`);
      await onDataChanged();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to delete employee');
      setErrorMessage(msg);
      if (isNetworkError(err)) {
        onNetworkFailure(msg);
      }
    } finally {
      setDeletingId(null);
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

      {/* Add / Edit Employee Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit Employee' : 'Add Employee'}
            </h2>
            <p className="text-xs text-slate-500">
              Employees with active or historical hardware allocations are
              protected from deletion to preserve custody records.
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
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div>
            <label
              htmlFor="employee-name"
              className="block text-xs font-medium text-slate-700"
            >
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              id="employee-name"
              type="text"
              required
              maxLength={100}
              placeholder="e.g. Thandi Mokoena"
              value={form.fullName}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, fullName: e.target.value }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="employee-email"
              className="block text-xs font-medium text-slate-700"
            >
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              id="employee-email"
              type="email"
              required
              maxLength={100}
              placeholder="thandi.mokoena@company.co.za"
              value={form.email}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, email: e.target.value }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="employee-department"
              className="block text-xs font-medium text-slate-700"
            >
              Department
            </label>
            <input
              id="employee-department"
              type="text"
              maxLength={50}
              placeholder="e.g. Engineering"
              value={form.department}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, department: e.target.value }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3 flex justify-end pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'Saving...'
                : editingId
                  ? 'Save Changes'
                  : 'Add Employee'}
            </button>
          </div>
        </form>
      </section>

      {/* Employees Directory Table */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Employee Directory ({employees.length})
            </h3>
          </div>

          <div className="w-full sm:w-64">
            <input
              type="search"
              aria-label="Search employees"
              placeholder="Search name, email, department..."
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
                <th className="px-4 py-3">Full Name</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading && employees.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    Loading employees...
                  </td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    {employees.length === 0
                      ? 'No employees added yet. Use the form above to add your first employee.'
                      : 'No employees match your search.'}
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const isDeleting = deletingId === emp.id;
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/75">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {emp.fullName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {emp.department ?? '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {emp.email}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => startEdit(emp)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDelete(emp)}
                            className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            {isDeleting ? 'Deleting...' : 'Delete'}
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
