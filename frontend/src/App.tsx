import { ASSET_STATUSES } from './types/api';
import { apiClient } from './api/client';

export function App() {
  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          IT Asset Tracker
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Frontend scaffold ready — configured for{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
            {apiClient.defaults.baseURL}
          </code>{' '}
          supporting statuses: {ASSET_STATUSES.join(', ')}.
        </p>
      </div>
    </div>
  );
}

export default App;
