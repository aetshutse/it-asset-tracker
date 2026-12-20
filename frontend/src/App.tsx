import { useCallback, useEffect, useState } from 'react';
import {
  allocationApi,
  assetApi,
  employeeApi,
  getApiErrorMessage,
} from './api/client';
import { AllocationManager } from './components/AllocationManager';
import { AssetManager } from './components/AssetManager';
import { EmployeeManager } from './components/EmployeeManager';
import type {
  AllocationResponse,
  AssetResponse,
  EmployeeResponse,
} from './types/api';

type ActiveTab = 'assets' | 'allocations' | 'employees';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('assets');
  const [assets, setAssets] = useState<AssetResponse[]>([]);
  const [allocations, setAllocations] = useState<AllocationResponse[]>([]);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [connectionWarning, setConnectionWarning] = useState<string | null>(
    null,
  );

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
          'Unable to connect to the Spring Boot backend at http://localhost:8080.',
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
  const availableCount = assets.filter((a) => a.status === 'AVAILABLE').length;
  const inUseCount = assets.filter((a) => a.status === 'IN_USE').length;
  const maintenanceCount = assets.filter(
    (a) => a.status === 'MAINTENANCE',
  ).length;
  const retiredCount = assets.filter((a) => a.status === 'RETIRED').length;
  const activeAllocationsCount = allocations.filter(
    (a) => a.returnDate === null,
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              IT Asset Tracker
            </h1>
            <p className="text-xs text-slate-500">
              Hardware inventory, lifecycle status, and employee custody
              management
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAllData()}
              disabled={loading}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-60"
            >
              {loading ? 'Refreshing...' : 'Refresh Data'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Backend Connection Warning Banner with Retry */}
        {connectionWarning && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-semibold text-amber-900">
                Backend API Connection Warning
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                {connectionWarning} Ensure Docker MySQL and the Spring Boot
                backend (<code className="font-mono">localhost:8080</code>) are
                running.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAllData()}
              disabled={loading}
              className="shrink-0 self-start rounded-lg bg-amber-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-60 sm:self-center"
            >
              {loading ? 'Retrying...' : 'Retry'}
            </button>
          </div>
        )}

        {/* Status KPI Summary Bar */}
        <section
          aria-label="Asset Status KPI Summary"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-xs font-medium text-slate-500">Total Assets</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {totalAssets}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-2xs">
            <p className="text-xs font-medium text-emerald-700">Available</p>
            <p className="mt-1 text-2xl font-bold text-emerald-900">
              {availableCount}
            </p>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 shadow-2xs">
            <p className="text-xs font-medium text-blue-700">In Use</p>
            <p className="mt-1 text-2xl font-bold text-blue-900">
              {inUseCount}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 shadow-2xs">
            <p className="text-xs font-medium text-amber-700">Maintenance</p>
            <p className="mt-1 text-2xl font-bold text-amber-900">
              {maintenanceCount}
            </p>
          </div>

          <div className="col-span-2 rounded-xl border border-slate-200 bg-slate-100/70 p-4 shadow-2xs sm:col-span-1">
            <p className="text-xs font-medium text-slate-600">Retired</p>
            <p className="mt-1 text-2xl font-bold text-slate-800">
              {retiredCount}
            </p>
          </div>
        </section>

        {/* Navigation Tabs */}
        <nav
          aria-label="Primary sections"
          className="flex border-b border-slate-200"
        >
          <button
            type="button"
            onClick={() => setActiveTab('assets')}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === 'assets'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            <span>Assets</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {totalAssets}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('allocations')}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === 'allocations'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            <span>Allocations</span>
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
              {activeAllocationsCount} active
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('employees')}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === 'employees'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            <span>Employees</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {employees.length}
            </span>
          </button>
        </nav>

        {/* Active Tab View */}
        {activeTab === 'assets' && (
          <AssetManager
            assets={assets}
            loading={loading}
            onDataChanged={loadAllData}
            onNetworkFailure={(msg) => setConnectionWarning(msg)}
          />
        )}

        {activeTab === 'allocations' && (
          <AllocationManager
            allocations={allocations}
            assets={assets}
            employees={employees}
            loading={loading}
            onDataChanged={loadAllData}
            onNetworkFailure={(msg) => setConnectionWarning(msg)}
          />
        )}

        {activeTab === 'employees' && (
          <EmployeeManager
            employees={employees}
            loading={loading}
            onDataChanged={loadAllData}
            onNetworkFailure={(msg) => setConnectionWarning(msg)}
          />
        )}
      </main>
    </div>
  );
}

export default App;
