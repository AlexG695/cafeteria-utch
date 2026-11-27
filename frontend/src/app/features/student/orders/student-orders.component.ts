import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MatBottomSheet, MatBottomSheetModule } from '@angular/material/bottom-sheet';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { timer } from 'rxjs';
import { OrderDetailComponent } from '../../../core/components/order-detail.component';
import { ServiceRequestResponseDTO } from '../../../core/models/api.models';
import { OrdersApiService } from '../../../core/services/orders-api.service';
import { ViewportService } from '../../../core/services/viewport.service';
import {
  STATUS_CSS_CLASS,
  STATUS_ICONS,
  STATUS_LABELS,
  extractApiErrors,
  formatDateTime,
  formatMxn,
  isActiveOrderStatus,
} from '../../../core/utils/domain.utils';

type OrderFilter = 'ACTIVE' | 'HISTORY' | 'ALL';

@Component({
  selector: 'app-student-orders',
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatBottomSheetModule,
  ],
  template: `
    <section class="page-stack">
      <header class="page-header">
        <div>
          <h1>Mis pedidos</h1>
          <p class="page-subtitle">
            Consulta el avance y muestra tu folio en barra al recoger.
          </p>
        </div>

        <div class="header-actions">
          <a mat-flat-button routerLink="/estudiante/menu" class="btn-utch-primary">
            <mat-icon aria-hidden="true">add</mat-icon>
            Nuevo pedido
          </a>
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

      <div class="filter-row" role="group" aria-label="Filtrar pedidos">
        <button
          type="button"
          class="filter-chip"
          [class.chip-active]="filter() === 'ALL'"
          (click)="filter.set('ALL')"
        >
          Todos ({{ orders().length }})
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.chip-active]="filter() === 'ACTIVE'"
          (click)="filter.set('ACTIVE')"
        >
          Activos ({{ activeCount() }})
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.chip-active]="filter() === 'HISTORY'"
          (click)="filter.set('HISTORY')"
        >
          Finalizados ({{ historyCount() }})
        </button>
      </div>

      @if (loading()) {
        <div class="loading-box utch-card">
          <mat-spinner diameter="28"></mat-spinner>
          <span>Cargando tus pedidos...</span>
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
          <mat-icon aria-hidden="true">receipt_long</mat-icon>
          <div>No tienes pedidos en esta vista.</div>
          <a mat-stroked-button routerLink="/estudiante/menu" class="btn-utch-outline">
            Ver menú
          </a>
        </div>
      } @else {
        <div class="orders-grid">
          @for (order of filteredOrders(); track order.id) {
            <article
              class="order-card utch-card-interactive"
              [class.order-ready]="order.status === 'ATTENDED'"
              (click)="openDetail(order)"
              (keydown.enter)="openDetail(order)"
              tabindex="0"
              role="button"
              [attr.aria-label]="'Ver detalle del pedido ' + order.folio"
            >
              <div class="order-top">
                <div>
                  <span class="folio-label">Folio</span>
                  <div class="folio-code order-folio">{{ order.folio }}</div>
                </div>
                <span class="status-badge" [class]="statusClass(order.status)">
                  <mat-icon aria-hidden="true">{{ statusIcon(order.status) }}</mat-icon>
                  {{ statusLabel(order.status) }}
                </span>
              </div>

              <div class="order-body">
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
                  <h2 class="order-product">{{ order.categoryName || 'Producto' }}</h2>
                }

                @if (order.description && order.description !== 'Recolección en barra') {
                  <p class="order-general-note">Nota: {{ order.description }}</p>
                }

                <div class="order-meta">
                  <mat-icon aria-hidden="true">storefront</mat-icon>
                  <span>{{ order.assignedArea || 'Barra UTCH' }}</span>
                </div>

                @if (order.totalAmount !== null && order.totalAmount !== undefined) {
                  <div class="cash-summary-box order-cash-box">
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
                      <span>Cambio</span>
                      @if ((order.changeAmount ?? 0) > 0) {
                        <strong class="change-highlight">{{ formatPrice(order.changeAmount) }}</strong>
                      } @else {
                        <strong class="change-exact">Pago exacto</strong>
                      }
                    </div>
                  </div>
                }
              </div>

              <div class="order-footer">
                <span>{{ formatDate(order.createdAt) }}</span>
                <span class="detail-cue">
                  Ver historial
                  <mat-icon aria-hidden="true">chevron_right</mat-icon>
                </span>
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
      gap: 12px;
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

    .header-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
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
      padding: 6px 14px;
      font-size: 0.84rem;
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

    .orders-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
      gap: 16px;
    }

    .order-card {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 18px;
      cursor: pointer;
    }

    .order-card:focus-visible {
      outline: 2px solid var(--utch-green-text);
      outline-offset: 2px;
    }

    .order-card.order-ready {
      border-color: var(--utch-green);
    }

    .order-top {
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

    .order-folio {
      font-size: 1.08rem;
      font-weight: 600;
      color: var(--utch-text);
    }

    .order-ready .order-folio {
      color: var(--utch-green-text);
    }

    .order-product {
      font-size: 1rem;
      font-weight: 600;
      margin-bottom: 4px;
    }

    .order-meta {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.84rem;
      color: var(--utch-text-muted);
    }

    .order-meta mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .order-cash-box {
      margin-top: 10px;
    }

    .order-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-top: 10px;
      border-top: 1px solid var(--utch-border);
      font-size: 0.8rem;
      color: var(--utch-text-muted);
    }

    .detail-cue {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      color: var(--utch-green-text);
      font-weight: 600;
    }

    .detail-cue mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
  `,
})
export class StudentOrdersComponent implements OnInit {
  private readonly ordersApi = inject(OrdersApiService);
  private readonly viewport = inject(ViewportService);
  private readonly dialog = inject(MatDialog);
  private readonly bottomSheet = inject(MatBottomSheet);
  private readonly destroyRef = inject(DestroyRef);

  readonly orders = signal<ServiceRequestResponseDTO[]>([]);
  readonly loading = signal(true);
  readonly errors = signal<string[]>([]);
  readonly filter = signal<OrderFilter>('ALL');

  readonly activeCount = computed(
    () => this.orders().filter((o) => isActiveOrderStatus(o.status)).length
  );
  readonly historyCount = computed(
    () => this.orders().filter((o) => !isActiveOrderStatus(o.status)).length
  );

  readonly filteredOrders = computed(() => {
    const mode = this.filter();
    return this.orders().filter((order) => {
      if (mode === 'ACTIVE') return isActiveOrderStatus(order.status);
      if (mode === 'HISTORY') return !isActiveOrderStatus(order.status);
      return true;
    });
  });

  ngOnInit(): void {
    this.loadOrders(false);

    timer(30000, 30000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (typeof document === 'undefined' || document.visibilityState === 'visible') {
          this.loadOrders(true);
        }
      });
  }

  loadOrders(silent: boolean): void {
    if (!silent) {
      this.loading.set(true);
    }
    this.errors.set([]);

    this.ordersApi.getMyOrders().subscribe({
      next: (items) => {
        const sorted = [...items].sort((a, b) => {
          const aActive = isActiveOrderStatus(a.status) ? 0 : 1;
          const bActive = isActiveOrderStatus(b.status) ? 0 : 1;
          if (aActive !== bActive) return aActive - bActive;
          return b.createdAt.localeCompare(a.createdAt);
        });
        this.orders.set(sorted);
        this.loading.set(false);
      },
      error: (err) => {
        this.errors.set(extractApiErrors(err));
        this.loading.set(false);
      },
    });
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

  statusLabel = (s: ServiceRequestResponseDTO['status']) => STATUS_LABELS[s];
  statusIcon = (s: ServiceRequestResponseDTO['status']) => STATUS_ICONS[s];
  statusClass = (s: ServiceRequestResponseDTO['status']) => STATUS_CSS_CLASS[s];
  formatDate = (iso: string) => formatDateTime(iso);
  formatPrice = (amount: number | null | undefined) => formatMxn(amount);
}
