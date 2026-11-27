import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ServiceCategoryResponseDTO } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class CatalogApiService {
  private readonly http = inject(HttpClient);

  getActiveCategories(): Observable<ServiceCategoryResponseDTO[]> {
    return this.http.get<ServiceCategoryResponseDTO[]>('/api/catalog/categories');
  }
}
