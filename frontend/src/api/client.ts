import axios from 'axios';
import type {
  AllocationResponse,
  ApiErrorResponse,
  AssetRequest,
  AssetResponse,
  AssetStatus,
  AssetStatusUpdateRequest,
  CheckoutRequest,
  EmployeeRequest,
  EmployeeResponse,
  ReturnAllocationRequest,
} from '../types/api';

const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

export const employeeApi = {
  async list(): Promise<EmployeeResponse[]> {
    const response = await apiClient.get<EmployeeResponse[]>('/employees');
    return response.data;
  },

  async getById(id: string): Promise<EmployeeResponse> {
    const response = await apiClient.get<EmployeeResponse>(`/employees/${id}`);
    return response.data;
  },

  async create(payload: EmployeeRequest): Promise<EmployeeResponse> {
    const response = await apiClient.post<EmployeeResponse>('/employees', payload);
    return response.data;
  },

  async update(id: string, payload: EmployeeRequest): Promise<EmployeeResponse> {
    const response = await apiClient.put<EmployeeResponse>(`/employees/${id}`, payload);
    return response.data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/employees/${id}`);
  },
};

export const assetApi = {
  async list(status?: AssetStatus): Promise<AssetResponse[]> {
    const response = await apiClient.get<AssetResponse[]>('/assets', {
      params: status ? { status } : undefined,
    });
    return response.data;
  },

  async getById(id: string): Promise<AssetResponse> {
    const response = await apiClient.get<AssetResponse>(`/assets/${id}`);
    return response.data;
  },

  async create(payload: AssetRequest): Promise<AssetResponse> {
    const response = await apiClient.post<AssetResponse>('/assets', payload);
    return response.data;
  },

  async update(id: string, payload: AssetRequest): Promise<AssetResponse> {
    const response = await apiClient.put<AssetResponse>(`/assets/${id}`, payload);
    return response.data;
  },

  async updateStatus(id: string, status: AssetStatus): Promise<AssetResponse> {
    const body: AssetStatusUpdateRequest = { status };
    const response = await apiClient.patch<AssetResponse>(`/assets/${id}/status`, body);
    return response.data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/assets/${id}`);
  },
};

export const allocationApi = {
  async list(activeOnly = false): Promise<AllocationResponse[]> {
    const response = await apiClient.get<AllocationResponse[]>('/allocations', {
      params: { activeOnly },
    });
    return response.data;
  },

  async getById(id: string): Promise<AllocationResponse> {
    const response = await apiClient.get<AllocationResponse>(`/allocations/${id}`);
    return response.data;
  },

  async checkout(payload: CheckoutRequest): Promise<AllocationResponse> {
    const response = await apiClient.post<AllocationResponse>(
      '/allocations/checkout',
      payload,
    );
    return response.data;
  },

  async returnAsset(
    id: string,
    payload?: ReturnAllocationRequest,
  ): Promise<AllocationResponse> {
    const response = await apiClient.patch<AllocationResponse>(
      `/allocations/${id}/return`,
      payload ?? {},
    );
    return response.data;
  },
};

export function isNetworkError(error: unknown): boolean {
  return axios.isAxiosError(error) && !error.response;
}

export function getApiErrorMessage(
  error: unknown,
  fallback = 'An unexpected error occurred',
): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data;
    if (data) {
      if (data.errors && Object.keys(data.errors).length > 0) {
        return Object.values(data.errors).join('. ');
      }
      if (data.message) {
        return data.message;
      }
    }
    if (!error.response) {
      return 'Unable to reach backend API at http://localhost:8080';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
