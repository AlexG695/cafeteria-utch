export type UserRole = 'ROLE_STUDENT' | 'ROLE_AREA_MANAGER' | 'ROLE_ADMIN';

export type RequestStatus =
  | 'REGISTERED'
  | 'IN_REVIEW'
  | 'IN_PROGRESS'
  | 'ATTENDED'
  | 'CLOSED'
  | 'REJECTED';

export interface LoginRequestDTO {
  email: string;
  password: string;
}

export interface LoginResponseDTO {
  token: string;
  email: string;
  fullName: string;
  role: UserRole;
  userId: number;
}

export interface ServiceCategoryResponseDTO {
  id: number;
  name: string;
  description: string | null;
  active: boolean;
  price: number;
  areaId: number | null;
  responsibleAreaName: string | null;
  imageUrl: string | null;
}

export interface CreateServiceCategoryDTO {
  name: string;
  description?: string;
  areaId: number;
  active: boolean;
  price: number;
  imageUrl?: string | null;
}

export interface UpdateServiceCategoryDTO {
  name: string;
  description?: string;
  areaId: number;
  active: boolean;
  price: number;
  imageUrl?: string | null;
}

export interface OrderItemRequestDTO {
  categoryId: number;
  quantity: number;
  notes?: string;
}

export interface OrderItemResponseDTO {
  categoryId: number | null;
  categoryName: string | null;
  areaName: string | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  notes: string | null;
}

export interface CreateServiceRequestDTO {
  categoryId?: number;
  items?: OrderItemRequestDTO[];
  description: string;
  totalAmount?: number | null;
  paymentAmount?: number | null;
}

export interface ServiceRequestResponseDTO {
  id: number;
  folio: string;
  studentIdNumber: string | null;
  categoryName: string | null;
  assignedArea: string | null;
  description: string | null;
  status: RequestStatus;
  totalAmount: number | null;
  paymentAmount: number | null;
  changeAmount: number | null;
  items: OrderItemResponseDTO[];
  createdAt: string;
  initialTraceabilityRecorded: boolean | null;
  notificationDeliveryStatus: string | null;
}

export interface UpdateStatusDTO {
  newStatus: RequestStatus;
  comment: string;
}

export interface RequestHistoryResponseDTO {
  id: number;
  changedAt: string;
  previousStatus: RequestStatus | null;
  newStatus: RequestStatus;
  comment: string | null;
  performedBy: string;
}

export interface AreaResponseDTO {
  id: number;
  name: string;
  description: string | null;
}

export interface CreateAreaDTO {
  name: string;
  description?: string;
}

export interface ApiErrorResponseDTO {
  timestamp: string;
  status: number;
  error: string;
  messages: string[];
}
