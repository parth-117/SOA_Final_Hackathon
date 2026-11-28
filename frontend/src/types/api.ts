export type Role = 'USER' | 'OPERATOR' | 'ADMIN';

export interface UserResponse {
  userId: number;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  expiresInMs: number;
  user: UserResponse;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  role?: Role;
}

export interface UserUpdateRequest {
  name?: string;
  email?: string;
  password?: string;
  role?: Role;
}

export type ConnectorType = 'CCS2' | 'CHADEMO' | 'TYPE2' | 'NACS';
export type StationStatus = 'AVAILABLE' | 'CHARGING' | 'MAINTENANCE' | 'OFFLINE';

export interface StationRequest {
  location: string;
  status?: StationStatus;
  powerCapacity: number;
  connectorType: ConnectorType;
}

export interface StationResponse {
  stationId: number;
  location: string;
  status: StationStatus;
  powerCapacity: number;
  activeLoad: number;
  availablePower: number;
  activeSessions: number;
  connectorType: ConnectorType;
}

export interface GridLoadSummaryResponse {
  totalStations: number;
  availableStations: number;
  totalCapacityKw: number;
  totalActiveLoadKw: number;
  utilizationPercent: number;
  gridStabilityStatus: 'STABLE' | 'HIGH_LOAD' | 'CRITICAL' | string;
}

export type SessionStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface PlugInRequest {
  userId?: number;
  stationId: number;
  requestedPowerKw?: number;
}

export interface EnergyUpdateRequest {
  energyAddedKwh: number;
}

export interface SessionUpdateRequest {
  energyConsumed?: number;
  sessionStatus?: SessionStatus;
}

export interface SessionResponse {
  sessionId: number;
  userId: number;
  stationId: number;
  energyConsumed: number;
  powerAllocatedKw: number;
  sessionStatus: SessionStatus;
  createdAt: string;
  updatedAt: string | null;
  completedAt: string | null;
}

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface BillingRequest {
  sessionId: number;
  userId?: number;
  stationId?: number;
  energyConsumed: number;
  gridUtilizationPercent?: number;
}

export interface BillingUpdateRequest {
  totalCost?: number;
  paymentStatus?: PaymentStatus;
}

export interface PaymentRequest {
  paymentMethod?: string;
}

export interface BillingResponse {
  billingId: number;
  sessionId: number;
  userId: number;
  stationId: number;
  energyConsumed: number;
  ratePerKwh: number;
  peakMultiplier: number;
  totalCost: number;
  paymentStatus: PaymentStatus;
  timestamp: string;
}

export interface ApiErrorPayload {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
  path?: string;
  validationErrors?: Record<string, string>;
}

export interface GatewayHealth {
  status: string;
}
