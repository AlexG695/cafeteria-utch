import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreateServiceRequestDTO,
  RequestHistoryResponseDTO,
  ServiceRequestResponseDTO,
  UpdateStatusDTO,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class OrdersApiService {
  private readonly http = inject(HttpClient);

  createOrder(dto: CreateServiceRequestDTO): Observable<ServiceRequestResponseDTO> {
    return this.http.post<ServiceRequestResponseDTO>('/api/requests', dto);
  }

  getMyOrders(): Observable<ServiceRequestResponseDTO[]> {
    return this.http.get<ServiceRequestResponseDTO[]>('/api/requests/my');
  }

  getOrderById(id: number): Observable<ServiceRequestResponseDTO> {
    return this.http.get<ServiceRequestResponseDTO>(`/api/requests/${id}`);
  }

  getOrderHistory(id: number): Observable<RequestHistoryResponseDTO[]> {
    return this.http.get<RequestHistoryResponseDTO[]>(`/api/requests/${id}/history`);
  }

  getOrdersByArea(areaId: number): Observable<ServiceRequestResponseDTO[]> {
    return this.http.get<ServiceRequestResponseDTO[]>(`/api/requests/area/${areaId}`);
  }

  updateOrderStatus(id: number, dto: UpdateStatusDTO): Observable<ServiceRequestResponseDTO> {
    return this.http.patch<ServiceRequestResponseDTO>(`/api/requests/${id}/status`, dto);
  }
}
