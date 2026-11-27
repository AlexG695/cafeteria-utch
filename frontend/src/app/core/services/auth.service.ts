import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { LoginRequestDTO, LoginResponseDTO, UserRole } from '../models/api.models';
import { CART_STORAGE_KEY } from './cart.service';

const STORAGE_KEY = 'utch_cafeteria_auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly sessionSignal = signal<LoginResponseDTO | null>(this.loadStoredSession());

  readonly session = this.sessionSignal.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.sessionSignal()?.token));
  readonly currentUser = computed(() => this.sessionSignal());
  readonly role = computed<UserRole | null>(() => this.sessionSignal()?.role ?? null);
  readonly token = computed<string | null>(() => this.sessionSignal()?.token ?? null);

  login(credentials: LoginRequestDTO): Observable<LoginResponseDTO> {
    return this.http.post<LoginResponseDTO>('/api/auth/login', credentials).pipe(
      tap((response) => {
        this.sessionSignal.set(response);
        this.persistSession(response);
      })
    );
  }

  logout(navigate = true): void {
    this.sessionSignal.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Ignore storage failures in restricted contexts
    }
    if (navigate) {
      void this.router.navigate(['/iniciar-sesion']);
    }
  }

  getHomeRoute(role: UserRole | null | undefined = this.role()): string {
    switch (role) {
      case 'ROLE_STUDENT':
        return '/estudiante/menu';
      case 'ROLE_AREA_MANAGER':
        return '/personal/pedidos';
      case 'ROLE_ADMIN':
        return '/admin/pedidos';
      default:
        return '/iniciar-sesion';
    }
  }

  private persistSession(session: LoginResponseDTO): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota issues
    }
  }

  private loadStoredSession(): LoginResponseDTO | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<LoginResponseDTO>;
      if (parsed.token && parsed.email && parsed.role && parsed.userId !== undefined) {
        return parsed as LoginResponseDTO;
      }
      return null;
    } catch {
      return null;
    }
  }
}
