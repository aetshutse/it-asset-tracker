import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { employeeApi, getApiErrorMessage } from '../../api/client';
import type {
  EmployeeRequest,
  EmployeeResponse,
} from '../../types/api';
import { Modal } from '../../components/ui/Modal';

interface EmployeeFormState {
  fullName: string;
  department: string;
  email: string;
}

interface EmployeeFormModalProps {
  open: boolean;
  employee: EmployeeResponse | null;
  onClose: () => void;
  onMutationStart: () => void;
  onSuccess: (message: string) => void;
  onDataChanged: () => Promise<void>;
}

const INITIAL_FORM: EmployeeFormState = {
  fullName: '',
  department: '',
  email: '',
};

export function EmployeeFormModal({
  open,
  employee,
  onClose,
  onMutationStart,
  onSuccess,
  onDataChanged,
}: EmployeeFormModalProps) {
  const [form, setForm] = useState<EmployeeFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm(
      employee
        ? {
            fullName: employee.fullName,
            department: employee.department ?? '',
            email: employee.email,
          }
        : INITIAL_FORM,
    );
    setFormError(null);
  }, [open, employee]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    onMutationStart();
    setSubmitting(true);

    const payload: EmployeeRequest = {
      fullName: form.fullName.trim(),
      department: form.department.trim() || null,
      email: form.email.trim(),
    };

    try {
      if (employee) {
        const updated = await employeeApi.update(employee.id, payload);
        onSuccess(`Saved changes to ${updated.fullName}.`);
      } else {
        const created = await employeeApi.create(payload);
        onSuccess(`Added ${created.fullName} to the directory.`);
      }
      onClose();
      await onDataChanged();
    } catch (err: unknown) {
      setFormError(getApiErrorMessage(err, 'Could not save employee.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title={employee ? 'Edit employee' : 'New employee'}
      subtitle="Team members with active or historical hardware allocations are protected from deletion."
      busy={submitting}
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

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="employee-name" className="ui-label">
            Full name <span className="text-[var(--status-danger)]">*</span>
          </label>
          <input
            id="employee-name"
            type="text"
            required
            maxLength={100}
            placeholder="e.g. Thandi Mokoena"
            value={form.fullName}
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                fullName: event.target.value,
              }))
            }
            className="ui-input"
          />
        </div>

        <div>
          <label htmlFor="employee-email" className="ui-label">
            Email address{' '}
            <span className="text-[var(--status-danger)]">*</span>
          </label>
          <input
            id="employee-email"
            type="email"
            required
            maxLength={100}
            placeholder="thandi.mokoena@company.co.za"
            value={form.email}
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                email: event.target.value,
              }))
            }
            className="ui-input"
          />
        </div>

        <div>
          <label htmlFor="employee-department" className="ui-label">
            Department
          </label>
          <input
            id="employee-department"
            type="text"
            maxLength={50}
            placeholder="e.g. Engineering"
            value={form.department}
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                department: event.target.value,
              }))
            }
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
            {submitting
              ? 'Saving...'
              : employee
                ? 'Save changes'
                : 'Add employee'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
