import { Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { OrderNotificationService } from '../../../core/services/order-notification.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatBottomSheet, MatBottomSheetModule } from '@angular/material/bottom-sheet';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { timer } from 'rxjs';
import { OrderDetailComponent } from '../../../core/components/order-detail.component';
import {
  AreaResponseDTO,
  RequestStatus,
  ServiceRequestResponseDTO,
} from '../../../core/models/api.models';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { AuthService } from '../../../core/services/auth.service';
import { OrdersApiService } from '../../../core/services/orders-api.service';
import { ViewportService } from '../../../core/services/viewport.service';
import {
  ALLOWED_TRANSITIONS,
  STATUS_CSS_CLASS,
  STATUS_ICONS,
  STATUS_LABELS,
  extractApiErrors,
  formatDateTime,
  formatMxn,
  isActiveOrderStatus,
} from '../../../core/utils/domain.utils';
import { UpdateStatusDialogComponent } from './update-status-dialog.component';

type BoardFilter = 'ACTIVE' | RequestStatus | 'ALL';
const STAFF_AREA_STORAGE_KEY = 'utch_staff_area_id';

@Component({
  selector: 'app-orders-board',
  standalone: true,
  imports: [
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatBottomSheetModule,
    MatSnackBarModule,
  ],
  template: `
    <section class="page-stack">
      <header class="page-header">
        <div>
          <h1>Pedidos</h1>
          <p class="page-subtitle">
            Gestiona preparación y entregas en barra siguiendo las transiciones válidas.
          </p>
        </div>

        <div class="header-controls">
          @if (isAdmin()) {
            <mat-form-field appearance="outline" class="area-select" subscriptSizing="dynamic">
              <mat-label>Barra</mat-label>
              <mat-select
                [value]="selectedAreaId()"
                (selectionChange)="onAdminAreaChange($event.value)"
              >
                @for (area of areas(); track area.id) {
                  <mat-option [value]="area.id">{{ area.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          } @else {
            <div class="staff-area-picker">
              <mat-form-field appearance="outline" class="area-id-input" subscriptSizing="dynamic">
                <mat-label>ID de barra</mat-label>
                <input
                  matInput
                  type="number"
                  min="1"
                  [value]="staffAreaInput()"
                  (input)="onStaffAreaInput($event)"
                />
              </mat-form-field>
              <button
                mat-stroked-button
                type="button"
                class="btn-utch-outline"
                (click)="applyStaffArea()"
              >
                Aplicar
              </button>
            </div>
          }

          <button
            mat-stroked-button
            type="button"
            class="btn-utch-outline"
            [disabled]="loading()"
            (click)="loadOrders(false)"
          >
            <mat-icon aria-hidden="true">refresh</mat-icon>
            Actualizar
          </button>
        </div>
      </header>

      <div class="filter-row" role="group" aria-label="Filtrar pedidos por estado">
        <button
          type="button"
          class="filter-chip"
          [class.chip-active]="filter() === 'ACTIVE'"
          (click)="filter.set('ACTIVE')"
        >
          Activos ({{ countByFilter('ACTIVE') }})
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.chip-active]="filter() === 'REGISTERED'"
          (click)="filter.set('REGISTERED')"
        >
          Recibido ({{ countByFilter('REGISTERED') }})
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.chip-active]="filter() === 'IN_PROGRESS'"
          (click)="filter.set('IN_PROGRESS')"
        >
          En preparación ({{ countByFilter('IN_PROGRESS') }})
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.chip-active]="filter() === 'ATTENDED'"
          (click)="filter.set('ATTENDED')"
        >
          Listo para recoger ({{ countByFilter('ATTENDED') }})
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.chip-active]="filter() === 'CLOSED'"
          (click)="filter.set('CLOSED')"
        >
          Entregado ({{ countByFilter('CLOSED') }})
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.chip-active]="filter() === 'ALL'"
          (click)="filter.set('ALL')"
        >
          Todos ({{ orders().length }})
        </button>
      </div>

      @if (loading()) {
        <div class="loading-box utch-card">
          <mat-spinner diameter="28"></mat-spinner>
          <span>Cargando pedidos de la barra #{{ selectedAreaId() }}...</span>
        </div>
      } @else if (errors().length > 0) {
        <div class="utch-error-banner" role="alert">
          <mat-icon aria-hidden="true">error_outline</mat-icon>
          <div>
            @for (msg of errors(); track msg) {
              <div>{{ msg }}</div>
            }
          </div>
        </div>
      } @else if (filteredOrders().length === 0) {
        <div class="utch-empty-state">
          <mat-icon aria-hidden="true">inbox</mat-icon>
          <div>No hay pedidos en esta categoría para la barra seleccionada.</div>
        </div>
      } @else {
        <div class="board-grid">
          @for (order of filteredOrders(); track order.id) {
            <article class="board-card utch-card" [class.board-card-ready]="order.status === 'ATTENDED'">
              <div class="card-top">
                <div>
                  <span class="folio-label">Folio</span>
                  <div class="folio-code card-folio">{{ order.folio }}</div>
                </div>
                <span class="status-badge" [class]="statusClass(order.status)">
                  <mat-icon aria-hidden="true">{{ statusIcon(order.status) }}</mat-icon>
                  {{ statusLabel(order.status) }}
                </span>
              </div>

              <div class="card-main">
                @if (order.items && order.items.length > 0) {
                  <ul class="order-items-list">
                    @for (item of order.items; track $index) {
                      <li class="order-item-line">
                        <div class="order-item-main">
                          <span>
                            <span class="order-item-qty">{{ item.quantity }}x</span>
                            {{ item.categoryName }}
                          </span>
                          <span class="order-item-subtotal">{{ formatPrice(item.subtotal) }}</span>
                        </div>
                        @if (item.notes) {
                          <span class="order-item-notes">{{ item.notes }}</span>
                        }
                      </li>
                    }
                  </ul>
                } @else {
                  <h2 class="card-product">{{ order.categoryName || 'Producto' }}</h2>
                }

                @if (order.description && order.description !== 'Recolección en barra') {
                  <p class="order-general-note">Nota: {{ order.description }}</p>
                }

                <div class="card-meta-list">
                  <span>
                    <mat-icon aria-hidden="true">badge</mat-icon>
                    Matrícula: <code class="folio-code">{{ order.studentIdNumber || '—' }}</code>
                  </span>
                  <span>
                    <mat-icon aria-hidden="true">schedule</mat-icon>
                    {{ formatDate(order.createdAt) }}
                  </span>
                </div>

                @if (order.totalAmount !== null && order.totalAmount !== undefined) {
                  <div class="cash-summary-box cash-board-box">
                    <div class="cash-summary-row">
                      <span>Total</span>
                      <strong>{{ formatPrice(order.totalAmount) }}</strong>
                    </div>
                    <div class="cash-summary-row">
                      <span>Paga con</span>
                      <strong>
                        {{ order.paymentAmount !== null ? formatPrice(order.paymentAmount) : formatPrice(order.totalAmount) }}
                      </strong>
                    </div>
                    <div class="cash-summary-row">
                      <span>Cambio a preparar</span>
                      @if ((order.changeAmount ?? 0) > 0) {
                        <strong class="change-highlight">{{ formatPrice(order.changeAmount) }}</strong>
                      } @else {
                        <strong class="change-exact">Pago exacto</strong>
                      }
                    </div>
                  </div>
                }
              </div>

              <div class="card-actions">
                <div class="transitions-row">
                  @if (transitionsFor(order.status).length === 0) {
                    <span class="terminal-label">
                      <mat-icon aria-hidden="true">lock_outline</mat-icon>
                      Pedido finalizado
                    </span>
                  } @else {
                    @for (nextStatus of transitionsFor(order.status); track nextStatus; let first = $first) {
                      @if (first) {
                        <button
                          type="button"
                          mat-flat-button
                          [class]="transitionButtonClass(nextStatus, true)"
                          (click)="openUpdateStatus(order, nextStatus)"
                        >
                          {{ statusLabel(nextStatus) }}
                        </button>
                      } @else {
                        <button
                          type="button"
                          mat-stroked-button
                          [class]="transitionButtonClass(nextStatus, false)"
                          (click)="openUpdateStatus(order, nextStatus)"
                        >
                          {{ statusLabel(nextStatus) }}
                        </button>
                      }
                    }
                  }
                </div>

                <button
                  mat-button
                  type="button"
                  class="history-btn"
                  (click)="openDetail(order)"
                >
                  <mat-icon aria-hidden="true">history</mat-icon>
                  Historial
                </button>
              </div>
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: `
    .page-stack {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .page-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }

    .page-header h1 {
      font-size: 1.5rem;
      font-weight: 700;
    }

    .page-subtitle {
      margin: 4px 0 0;
      color: var(--utch-text-muted);
      font-size: 0.92rem;
    }

    .header-controls {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .area-select {
      min-inline-size: 220px;
    }

    .staff-area-picker {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .area-id-input {
      inline-size: 112px;
    }

    .filter-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .filter-chip {
      appearance: none;
      background-color: var(--utch-surface);
      border: 1px solid var(--utch-border);
      color: var(--utch-text-muted);
      border-radius: 8px;
      padding: 6px 12px;
      font-size: 0.82rem;
      font-weight: 500;
      cursor: pointer;
      min-block-size: var(--target-size);
    }

    .filter-chip.chip-active {
      background-color: var(--utch-green-subtle);
      border-color: var(--utch-green);
      color: var(--utch-green-text);
      font-weight: 600;
    }

    .loading-box {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 24px;
      color: var(--utch-text-muted);
    }

    .board-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
      gap: 16px;
    }

    .board-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 14px;
      padding: 18px;
    }

    .board-card-ready {
      border-color: var(--utch-green);
    }

    .card-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }

    .folio-label {
      display: block;
      font-size: 0.72rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--utch-text-muted);
    }

    .card-folio {
      font-size: 1.08rem;
      font-weight: 600;
    }

    .card-product {
      font-size: 1.05rem;
      font-weight: 600;
      margin-bottom: 8px;
    }

    .card-meta-list {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 0.83rem;
      color: var(--utch-text-muted);
    }

    .card-meta-list span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .card-meta-list mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .cash-board-box {
      margin-top: 10px;
    }

    .card-actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--utch-border);
    }

    .transitions-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }

    .btn-reject.mat-mdc-outlined-button {
      --mdc-outlined-button-outline-color: var(--utch-danger-border);
      --mdc-outlined-button-label-text-color: var(--utch-danger-text);
      --mat-outlined-button-outline-color: var(--utch-danger-border);
      --mat-outlined-button-label-text-color: var(--utch-danger-text);
      border-radius: 8px;
      min-block-size: var(--target-size);
    }

    .terminal-label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.84rem;
      color: var(--utch-text-muted);
    }

    .terminal-label mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .history-btn {
      align-self: flex-start;
      color: var(--utch-text-muted);
      padding: 0 8px;
      min-inline-size: 0;
    }
  `,
})
export class OrdersBoardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly adminApi = inject(AdminApiService);
  private readonly ordersApi = inject(OrdersApiService);
  private readonly viewport = inject(ViewportService);
  private readonly dialog = inject(MatDialog);
  private readonly bottomSheet = inject(MatBottomSheet);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly notifications = inject(OrderNotificationService);

  readonly isAdmin = computed(() => this.authService.role() === 'ROLE_ADMIN');
  readonly areas = signal<AreaResponseDTO[]>([]);
  readonly selectedAreaId = signal<number>(this.loadInitialAreaId());
  readonly staffAreaInput = signal<string>(String(this.selectedAreaId()));

  readonly orders = signal<ServiceRequestResponseDTO[]>([]);
  readonly loading = signal(true);
  readonly errors = signal<string[]>([]);
  readonly filter = signal<BoardFilter>('ACTIVE');

  readonly filteredOrders = computed(() => {
    const activeFilter = this.filter();
    return this.orders().filter((order) => {
      if (activeFilter === 'ALL') return true;
      if (activeFilter === 'ACTIVE') return isActiveOrderStatus(order.status);
      return order.status === activeFilter;
    });
  });

  constructor() {
    effect(() => this.notifications.setActiveArea(this.selectedAreaId()));
  }

  ngOnInit(): void {
    if (this.isAdmin()) {
      this.adminApi.getAreas().subscribe({
        next: (areas) => {
          this.areas.set(areas);
          if (areas.length > 0 && !areas.some((a) => a.id === this.selectedAreaId())) {
            this.selectedAreaId.set(areas[0].id);
          }
          this.loadOrders(false);
        },
        error: (err) => {
          this.errors.set(extractApiErrors(err));
          this.loading.set(false);
        },
      });
    } else {
      this.loadOrders(false);
    }

    timer(30000, 30000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (typeof document === 'undefined' || document.visibilityState === 'visible') {
          this.loadOrders(true);
        }
      });
  }

  onAdminAreaChange(areaId: number): void {
    this.selectedAreaId.set(areaId);
    this.loadOrders(false);
  }

  onStaffAreaInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.staffAreaInput.set(input.value);
  }

  applyStaffArea(): void {
    const parsed = Number(this.staffAreaInput());
    if (!Number.isInteger(parsed) || parsed < 1) {
      this.snackBar.open('Ingresa un ID de barra válido (número entero positivo)', 'Cerrar', {
        duration: 3000,
      });
      return;
    }
    this.selectedAreaId.set(parsed);
    try {
      localStorage.setItem(STAFF_AREA_STORAGE_KEY, String(parsed));
    } catch {
      // Ignore storage failures
    }
    this.loadOrders(false);
  }

  loadOrders(silent: boolean): void {
    const areaId = this.selectedAreaId();
    if (!silent) {
      this.loading.set(true);
    }
    this.errors.set([]);

    this.ordersApi.getOrdersByArea(areaId).subscribe({
      next: (items) => {
        const sorted = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        this.orders.set(sorted);
        this.loading.set(false);
      },
      error: (err) => {
        this.errors.set(extractApiErrors(err));
        this.loading.set(false);
      },
    });
  }

  countByFilter(target: BoardFilter): number {
    if (target === 'ALL') return this.orders().length;
    if (target === 'ACTIVE') return this.orders().filter((o) => isActiveOrderStatus(o.status)).length;
    return this.orders().filter((o) => o.status === target).length;
  }

  transitionsFor(status: RequestStatus): readonly RequestStatus[] {
    return ALLOWED_TRANSITIONS[status];
  }

  transitionButtonClass(target: RequestStatus, isPrimary: boolean): string {
    if (target === 'REJECTED') return 'btn-reject';
    if (isPrimary) return 'btn-utch-primary';
    return 'btn-utch-outline';
  }

  openUpdateStatus(order: ServiceRequestResponseDTO, initialStatus: RequestStatus): void {
    const onUpdated = (updated?: ServiceRequestResponseDTO) => {
      if (!updated) return;
      this.orders.update((current) =>
        current.map((item) => (item.id === updated.id ? updated : item))
      );
      this.snackBar.open(
        `Pedido ${updated.folio} actualizado a ${STATUS_LABELS[updated.status]}`,
        'Cerrar',
        { duration: 3500 }
      );
    };

    if (this.viewport.isMobile()) {
      this.bottomSheet
        .open(UpdateStatusDialogComponent, { data: { order, initialStatus } })
        .afterDismissed()
        .subscribe(onUpdated);
    } else {
      this.dialog
        .open(UpdateStatusDialogComponent, {
          data: { order, initialStatus },
          width: '480px',
          maxWidth: '94vw',
        })
        .afterClosed()
        .subscribe(onUpdated);
    }
  }

  openDetail(order: ServiceRequestResponseDTO): void {
    if (this.viewport.isMobile()) {
      this.bottomSheet.open(OrderDetailComponent, { data: { order } });
    } else {
      this.dialog.open(OrderDetailComponent, {
        data: { order },
        width: '520px',
        maxWidth: '94vw',
      });
    }
  }

  statusLabel = (s: RequestStatus) => STATUS_LABELS[s];
  statusIcon = (s: RequestStatus) => STATUS_ICONS[s];
  statusClass = (s: RequestStatus) => STATUS_CSS_CLASS[s];
  formatDate = (iso: string) => formatDateTime(iso);
  formatPrice = (amount: number | null | undefined) => formatMxn(amount);

  private loadInitialAreaId(): number {
    if (this.authService.role() === 'ROLE_ADMIN') return 1;
    try {
      const saved = Number(localStorage.getItem(STAFF_AREA_STORAGE_KEY));
      return Number.isInteger(saved) && saved >= 1 ? saved : 1;
    } catch {
      return 1;
    }
  }
}
