import { useCallback, useEffect, useState } from 'react';
import {
  allocationApi,
  assetApi,
  employeeApi,
  getApiErrorMessage,
} from './api/client';
import { AllocationManager } from './components/AllocationManager';
import { AssetManager } from './components/AssetManager';
import { CheckoutModal } from './components/CheckoutModal';
import { EmployeeManager } from './components/EmployeeManager';
import {
  CustodyIcon,
  LaptopIcon,
  RefreshIcon,
  UsersIcon,
} from './components/Icons';
import type {
  AllocationResponse,
  AssetResponse,
  EmployeeResponse,
} from './types/api';

type ActiveSection = 'assets' | 'allocations' | 'employees';

export function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('assets');
  const [assets, setAssets] = useState<AssetResponse[]>([]);
  const [allocations, setAllocations] = useState<AllocationResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [connectionWarning, setConnectionWarning] = useState<string | null>(
    null,
  );

  // Shared Checkout Modal so admins can check out from either Assets or Custody
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutAssetId, setCheckoutAssetId] = useState<string | null>(null);
  const [checkoutToast, setCheckoutToast] = useState<string | null>(null);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [assetsData, allocationsData, employeesData] = await Promise.all([
        assetApi.list(),
        allocationApi.list(false),
        employeeApi.list(),
      ]);
      setAssets(assetsData);
      setAllocations(allocationsData);
      setEmployees(employeesData);
      setConnectionWarning(null);
    } catch (err: unknown) {
      setConnectionWarning(
        getApiErrorMessage(
          err,
          "Couldn't reach the backend server. Check that Docker MySQL and Spring Boot are running.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  const totalAssets = assets.length;
  const availableAssets = assets.filter((a) => a.status === 'AVAILABLE');
  const inUseCount = assets.filter((a) => a.status === 'IN_USE').length;
  const activeAllocationsCount = allocations.filter(
    (a) => a.returnDate === null,
  ).length;

  const availablePct =
    totalAssets > 0 ? Math.round((availableAssets.length / totalAssets) * 100) : 0;
  const inUsePct =
    totalAssets > 0 ? Math.round((inUseCount / totalAssets) * 100) : 0;

  function openCheckoutModal(preselectedAssetId?: string) {
    setCheckoutAssetId(preselectedAssetId ?? null);
    setCheckoutOpen(true);
  }

  async function handleCheckoutSuccess(created: AllocationResponse) {
    setCheckoutToast(
      `Checked out ${created.assetTag} to ${created.employeeName}.`,
    );
    await loadAllData();
  }

  const navItems: Array<{
    key: ActiveSection;
    label: string;
    shortLabel: string;
    badge: string;
    icon: typeof LaptopIcon;
  }> = [
    {
      key: 'assets',
      label: 'All Assets',
      shortLabel: 'Assets',
      badge: String(totalAssets),
      icon: LaptopIcon,
    },
    {
      key: 'allocations',
      label: 'Custody & Checkouts',
      shortLabel: 'Custody',
      badge: `${activeAllocationsCount} active`,
      icon: CustodyIcon,
    },
    {
      key: 'employees',
      label: 'Employees',
      shortLabel: 'Employees',
      badge: String(employees.length),
      icon: UsersIcon,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <CheckoutModal
        open={checkoutOpen}
        preselectedAssetId={checkoutAssetId}
        availableAssets={availableAssets}
        employees={employees}
        onClose={() => setCheckoutOpen(false)}
        onSuccess={handleCheckoutSuccess}
        onNetworkFailure={(msg) => setConnectionWarning(msg)}
      />

      {/* Sticky Top Utility Bar (Clean White Surface) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex h-15 items-center justify-between gap-4 px-4 sm:px-6 lg:px-7">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="IT Asset Tracker logo"
              className="h-8 w-8 shrink-0 object-contain"
            />
            <span
              className="truncate text-[17px] font-bold tracking-[-0.02em] text-[var(--text-primary)]"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              IT Asset Tracker
            </span>
          </div>

          <div className="flex items-center gap-4">
            <p className="hidden text-[13px] font-medium text-[var(--text-secondary)] tabular-nums sm:block">
              {totalAssets} {totalAssets === 1 ? 'asset' : 'assets'} &middot;{' '}
              {activeAllocationsCount} in custody &middot; {employees.length}{' '}
              {employees.length === 1 ? 'employee' : 'employees'}
            </p>

            <button
              type="button"
              onClick={() => void loadAllData()}
              disabled={loading}
              aria-label="Refresh workspace data"
              className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-[var(--border-muted)] bg-[var(--bg-surface)] px-3 text-[13px] font-semibold text-[var(--text-primary)] transition-colors duration-150 ease-out hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-50"
            >
              <RefreshIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <span>{loading ? 'Syncing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Segmented Switcher (< 1024px) */}
        <nav
          aria-label="Workspace navigation"
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 lg:hidden"
        >
          <div className="grid grid-cols-3 gap-1 rounded-[11px] border border-[var(--accent-border)] bg-[var(--accent-soft)] p-1">
            {navItems.map((item) => {
              const isActive = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setCheckoutToast(null);
                    setActiveSection(item.key);
                  }}
                  className={`inline-flex min-h-10.5 items-center justify-center gap-1.5 rounded-[8px] px-2 text-[13px] font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] ${
                    isActive
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="truncate">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Split Workspace Body: Left Rail (Desktop) + Pure White Main Canvas */}
      <div className="flex flex-1">
        <aside
          aria-label="Workspace sidebar"
          className="hidden w-64 shrink-0 flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-4 lg:flex"
        >
          <div>
            <p className="px-3 pb-2 text-[12px] font-semibold tracking-wide text-[var(--text-muted)]">
              Workspace
            </p>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setCheckoutToast(null);
                      setActiveSection(item.key);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-[10px] px-3 py-2.5 text-left text-[14px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] ${
                      isActive
                        ? 'border border-[var(--accent-border)] bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]'
                        : 'border border-transparent font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4.5 w-4.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span
                      className={`shrink-0 rounded-[6px] px-2 py-0.5 text-[12px] font-semibold tabular-nums ${
                        isActive
                          ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Subtle Fleet Readiness Card at Bottom of Sidebar */}
          <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-semibold text-[var(--text-primary)]">
                Fleet readiness
              </span>
              <span className="font-semibold text-[var(--status-success)] tabular-nums">
                {availableAssets.length} ready
              </span>
            </div>

            <div className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="bg-[var(--status-success-solid)] transition-all duration-200"
                style={{ width: `${availablePct}%` }}
              />
              <div
                className="bg-[var(--accent-primary)] transition-all duration-200"
                style={{ width: `${inUsePct}%` }}
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[12px] text-[var(--text-secondary)] tabular-nums">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--status-success-solid)]" />
                Available ({availablePct}%)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
                In use ({inUsePct}%)
              </span>
            </div>
          </div>
        </aside>

        {/* Main White Content Canvas */}
        <main className="min-w-0 flex-1 bg-[var(--bg-canvas)] px-4 py-6 sm:px-7 sm:py-8 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-6xl space-y-6">
            {connectionWarning && (
              <div
                role="alert"
                className="flex flex-col gap-4 rounded-[12px] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="max-w-prose">
                  <p className="text-[15px] font-bold text-[var(--text-primary)]">
                    Couldn&apos;t reach the backend server
                  </p>
                  <p className="mt-1 text-[14px] leading-[1.55] text-[var(--text-secondary)]">
                    {connectionWarning} Check that Docker MySQL and Spring Boot
                    on port 8080 are running, then retry.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadAllData()}
                  disabled={loading}
                  className="ui-btn-primary shrink-0 self-start sm:self-center"
                >
                  {loading ? 'Retrying...' : 'Retry connection'}
                </button>
              </div>
            )}

            {activeSection === 'assets' && (
              <AssetManager
                assets={assets}
                loading={loading}
                externalToast={checkoutToast}
                onClearExternalToast={() => setCheckoutToast(null)}
                onOpenCheckout={openCheckoutModal}
                onDataChanged={loadAllData}
                onNetworkFailure={(msg) => setConnectionWarning(msg)}
              />
            )}

            {activeSection === 'allocations' && (
              <AllocationManager
                allocations={allocations}
                loading={loading}
                externalToast={checkoutToast}
                onClearExternalToast={() => setCheckoutToast(null)}
                onOpenCheckout={() => openCheckoutModal()}
                onDataChanged={loadAllData}
                onNetworkFailure={(msg) => setConnectionWarning(msg)}
              />
            )}

            {activeSection === 'employees' && (
              <EmployeeManager
                employees={employees}
                assets={assets}
                loading={loading}
                onDataChanged={loadAllData}
                onNetworkFailure={(msg) => setConnectionWarning(msg)}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
