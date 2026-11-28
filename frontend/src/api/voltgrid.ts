import { apiRequest } from './client';
import type {
  AuthResponse,
  BillingRequest,
  BillingResponse,
  BillingUpdateRequest,
  ConnectorType,
  EnergyUpdateRequest,
  GatewayHealth,
  GridLoadSummaryResponse,
  LoginRequest,
  PaymentRequest,
  PlugInRequest,
  RegisterRequest,
  SessionResponse,
  SessionUpdateRequest,
  StationRequest,
  StationResponse,
  StationStatus,
  UserResponse,
  UserUpdateRequest,
} from '../types/api';

export const authApi = {
  register: (data: RegisterRequest) =>
    apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
      skipAuth: true,
    }),

  login: (data: LoginRequest) =>
    apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
      skipAuth: true,
    }),

  me: () => apiRequest<UserResponse>('/api/auth/me'),
};

export const userApi = {
  getAll: () => apiRequest<UserResponse[]>('/api/users'),
  getById: (userId: number) => apiRequest<UserResponse>(`/api/users/${userId}`),
  update: (userId: number, data: UserUpdateRequest) =>
    apiRequest<UserResponse>(`/api/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  remove: (userId: number) =>
    apiRequest<void>(`/api/users/${userId}`, {
      method: 'DELETE',
    }),
};

export const stationApi = {
  getAll: (filters?: { status?: StationStatus; connectorType?: ConnectorType; location?: string }) => {
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.connectorType) params.set('connectorType', filters.connectorType);
    if (filters?.location?.trim()) params.set('location', filters.location.trim());
    const qs = params.toString();
    return apiRequest<StationResponse[]>(`/api/stations${qs ? `?${qs}` : ''}`);
  },
  getAvailable: () => apiRequest<StationResponse[]>('/api/stations/available'),
  getGridLoad: () => apiRequest<GridLoadSummaryResponse>('/api/stations/grid-load'),
  getById: (stationId: number) => apiRequest<StationResponse>(`/api/stations/${stationId}`),
  create: (data: StationRequest) =>
    apiRequest<StationResponse>('/api/stations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (stationId: number, data: StationRequest) =>
    apiRequest<StationResponse>(`/api/stations/${stationId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  updateStatus: (stationId: number, status: StationStatus) =>
    apiRequest<StationResponse>(`/api/stations/${stationId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  remove: (stationId: number) =>
    apiRequest<void>(`/api/stations/${stationId}`, {
      method: 'DELETE',
    }),
};

export const sessionApi = {
  getAll: () => apiRequest<SessionResponse[]>('/api/sessions'),
  getById: (sessionId: number) => apiRequest<SessionResponse>(`/api/sessions/${sessionId}`),
  getByUserId: (userId: number) => apiRequest<SessionResponse[]>(`/api/sessions/user/${userId}`),
  getByStationId: (stationId: number) => apiRequest<SessionResponse[]>(`/api/sessions/station/${stationId}`),
  plugIn: (data: PlugInRequest) =>
    apiRequest<SessionResponse>('/api/sessions/plug-in', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  addEnergy: (sessionId: number, data: EnergyUpdateRequest) =>
    apiRequest<SessionResponse>(`/api/sessions/${sessionId}/energy`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  complete: (sessionId: number) =>
    apiRequest<SessionResponse>(`/api/sessions/${sessionId}/complete`, {
      method: 'POST',
    }),
  cancel: (sessionId: number) =>
    apiRequest<SessionResponse>(`/api/sessions/${sessionId}/cancel`, {
      method: 'POST',
    }),
  update: (sessionId: number, data: SessionUpdateRequest) =>
    apiRequest<SessionResponse>(`/api/sessions/${sessionId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  remove: (sessionId: number) =>
    apiRequest<void>(`/api/sessions/${sessionId}`, {
      method: 'DELETE',
    }),
};

export const billingApi = {
  getAll: () => apiRequest<BillingResponse[]>('/api/billings'),
  getById: (billingId: number) => apiRequest<BillingResponse>(`/api/billings/${billingId}`),
  getBySessionId: (sessionId: number) => apiRequest<BillingResponse>(`/api/billings/session/${sessionId}`),
  getByUserId: (userId: number) => apiRequest<BillingResponse[]>(`/api/billings/user/${userId}`),
  create: (data: BillingRequest) =>
    apiRequest<BillingResponse>('/api/billings', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  pay: (billingId: number, data?: PaymentRequest) =>
    apiRequest<BillingResponse>(`/api/billings/${billingId}/pay`, {
      method: 'POST',
      body: JSON.stringify(data ?? {}),
    }),
  update: (billingId: number, data: BillingUpdateRequest) =>
    apiRequest<BillingResponse>(`/api/billings/${billingId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  remove: (billingId: number) =>
    apiRequest<void>(`/api/billings/${billingId}`, {
      method: 'DELETE',
    }),
};

export const gatewayApi = {
  health: () => apiRequest<GatewayHealth>('/actuator/health', { skipAuth: true }),
};
