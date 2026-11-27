import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { EMPTY, Observable, Subscription, catchError, interval, startWith, switchMap } from 'rxjs';
import { RequestStatus, ServiceRequestResponseDTO } from '../models/api.models';
import { AuthService } from './auth.service';
import { OrdersApiService } from './orders-api.service';
import { STATUS_LABELS } from '../utils/domain.utils';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: number;
  read: boolean;
  requestId: number;
}

export type BrowserPermission = 'default' | 'granted' | 'denied';

const POLL_INTERVAL_MS = 12000;
const MAX_NOTIFICATIONS = 20;
const STAFF_AREA_STORAGE_KEY = 'utch_staff_area_id';

@Injectable({ providedIn: 'root' })
export class OrderNotificationService {
  private readonly authService = inject(AuthService);
  private readonly ordersApi = inject(OrdersApiService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  private readonly notificationsSignal = signal<AppNotification[]>([]);
  private readonly permissionSignal = signal<BrowserPermission>(this.readPermission());
  private readonly activeAreaIdSignal = signal<number>(this.loadInitialAreaId());

  readonly notifications = this.notificationsSignal.asReadonly();
  readonly browserPermission = this.permissionSignal.asReadonly();
  readonly unreadCount = computed(() => this.notificationsSignal().filter((n) => !n.read).length);

  private pollSubscription: Subscription | null = null;
  private knownStatuses: Map<number, RequestStatus> | null = null;
  private knownIds: Set<number> | null = null;
  private counter = 0;

  constructor() {
    // Arranca al iniciar sesion y se detiene al cerrarla; reinicia si cambia el rol o la barra activa.
    effect(() => {
      const role = this.authService.role();
      const areaId = this.activeAreaIdSignal();
      untracked(() => {
        this.stopPolling();
        if (role === 'ROLE_STUDENT') {
          this.startPolling(() => this.ordersApi.getMyOrders(), (orders) => this.handleStudentOrders(orders));
        } else if (role === 'ROLE_AREA_MANAGER' || role === 'ROLE_ADMIN') {
          this.startPolling(
            () => this.ordersApi.getOrdersByArea(areaId),
            (orders) => this.handleStaffOrders(orders)
          );
        } else {
          this.notificationsSignal.set([]);
        }
      });
    });
  }

  setActiveArea(areaId: number): void {
    if (Number.isInteger(areaId) && areaId >= 1) {
      this.activeAreaIdSignal.set(areaId);
    }
  }

  markAllAsRead(): void {
    this.notificationsSignal.update((list) => list.map((n) => ({ ...n, read: true })));
  }

  async requestBrowserPermission(): Promise<void> {
    if (typeof Notification === 'undefined') return;
    try {
      const result = await Notification.requestPermission();
      this.permissionSignal.set(result as BrowserPermission);
    } catch {
      this.permissionSignal.set(this.readPermission());
    }
  }

  openTarget(): void {
    void this.router.navigate([
      this.authService.role() === 'ROLE_STUDENT' ? '/estudiante/pedidos' : this.authService.getHomeRoute(),
    ]);
  }

  private startPolling(
    fetcher: () => Observable<ServiceRequestResponseDTO[]>,
    handler: (orders: ServiceRequestResponseDTO[]) => void
  ): void {
    this.pollSubscription = interval(POLL_INTERVAL_MS)
      .pipe(
        startWith(0),
        switchMap(() =>
          fetcher().pipe(
            catchError((error: unknown) => {
              // El interceptor ya maneja el 401; cualquier otro error se ignora en silencio.
              if (error instanceof HttpErrorResponse && error.status === 401) {
                return EMPTY;
              }
              return EMPTY;
            })
          )
        )
      )
      .subscribe((orders) => handler(orders));
  }

  private stopPolling(): void {
    this.pollSubscription?.unsubscribe();
    this.pollSubscription = null;
    this.knownStatuses = null;
    this.knownIds = null;
  }

  private handleStudentOrders(orders: ServiceRequestResponseDTO[]): void {
    if (this.knownStatuses === null) {
      this.knownStatuses = new Map(orders.map((o) => [o.id, o.status]));
      return;
    }

    for (const order of orders) {
      const previous = this.knownStatuses.get(order.id);
      if (previous !== undefined && previous !== order.status) {
        this.notify(
          'Actualización de pedido',
          `Tu pedido ${order.folio} ahora está: ${STATUS_LABELS[order.status]}`,
          order.id
        );
      }
      this.knownStatuses.set(order.id, order.status);
    }
  }

  private handleStaffOrders(orders: ServiceRequestResponseDTO[]): void {
    if (this.knownIds === null) {
      this.knownIds = new Set(orders.map((o) => o.id));
      return;
    }

    for (const order of orders) {
      if (!this.knownIds.has(order.id)) {
        this.knownIds.add(order.id);
        this.notify(
          'Nuevo pedido recibido',
          `Folio ${order.folio} — ${order.categoryName ?? 'Pedido'}`,
          order.id
        );
      }
    }
  }

  private notify(title: string, message: string, requestId: number): void {
    const notification: AppNotification = {
      id: `${Date.now()}-${this.counter++}`,
      title,
      message,
      timestamp: Date.now(),
      read: false,
      requestId,
    };

    this.notificationsSignal.update((list) => [notification, ...list].slice(0, MAX_NOTIFICATIONS));

    this.snackBar
      .open(message, 'Ver', { duration: 7000, verticalPosition: 'top', horizontalPosition: 'center' })
      .onAction()
      .subscribe(() => this.openTarget());

    this.showNativeNotification(title, message);
  }

  private showNativeNotification(title: string, body: string): void {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      const native = new Notification(title, { body });
      native.onclick = () => {
        window.focus();
        native.close();
      };
    } catch {
      // Algunos navegadores moviles exigen service worker; se ignora el error.
    }
  }

  private readPermission(): BrowserPermission {
    return typeof Notification === 'undefined' ? 'denied' : (Notification.permission as BrowserPermission);
  }

  private loadInitialAreaId(): number {
    try {
      const saved = Number(localStorage.getItem(STAFF_AREA_STORAGE_KEY));
      return Number.isInteger(saved) && saved >= 1 ? saved : 1;
    } catch {
      return 1;
    }
  }
}
