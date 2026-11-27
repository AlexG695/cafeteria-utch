import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AreaResponseDTO,
  CreateAreaDTO,
  CreateServiceCategoryDTO,
  ServiceCategoryResponseDTO,
  UpdateServiceCategoryDTO,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly http = inject(HttpClient);

  getAreas(): Observable<AreaResponseDTO[]> {
    return this.http.get<AreaResponseDTO[]>('/api/admin/areas');
  }

  createArea(dto: CreateAreaDTO): Observable<AreaResponseDTO> {
    return this.http.post<AreaResponseDTO>('/api/admin/areas', dto);
  }

  getAllCategories(): Observable<ServiceCategoryResponseDTO[]> {
    return this.http.get<ServiceCategoryResponseDTO[]>('/api/admin/categories');
  }

  createCategory(dto: CreateServiceCategoryDTO): Observable<ServiceCategoryResponseDTO> {
    return this.http.post<ServiceCategoryResponseDTO>('/api/admin/categories', dto);
  }

  updateCategory(id: number, dto: UpdateServiceCategoryDTO): Observable<ServiceCategoryResponseDTO> {
    return this.http.put<ServiceCategoryResponseDTO>(`/api/admin/categories/${id}`, dto);
  }
}
