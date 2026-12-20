export type AssetStatus = 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'RETIRED';

export const ASSET_STATUSES: readonly AssetStatus[] = [
  'AVAILABLE',
  'IN_USE',
  'MAINTENANCE',
  'RETIRED',
] as const;

export interface EmployeeRequest {
  fullName: string;
  department?: string | null;
  email: string;
}

export interface EmployeeResponse {
  id: string;
  fullName: string;
  department: string | null;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssetRequest {
  assetTag: string;
  deviceType: string;
  modelName: string;
  serialNumber?: string | null;
  status?: AssetStatus | null;
  notes?: string | null;
}

export interface AssetResponse {
  id: string;
  assetTag: string;
  deviceType: string;
  modelName: string;
  serialNumber: string | null;
  status: AssetStatus;
  notes: string | null;
  assignedEmployeeId: string | null;
  assignedEmployeeName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssetStatusUpdateRequest {
  status: AssetStatus;
}

export interface CheckoutRequest {
  assetId: string;
  employeeId: string;
  checkoutDate: string;
  notes?: string | null;
}

export interface ReturnAllocationRequest {
  returnDate?: string | null;
}

export interface AllocationResponse {
  id: string;
  assetId: string;
  assetTag: string;
  assetModelName: string;
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  checkoutDate: string;
  returnDate: string | null;
  notes: string | null;
  createdAt: string;
}

export interface ApiErrorResponse {
  status: number;
  message: string;
  timestamp: string;
  errors: Record<string, string> | null;
}
