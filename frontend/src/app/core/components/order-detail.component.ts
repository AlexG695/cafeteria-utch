import { Component, Inject, Optional, inject, signal, OnInit } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RequestHistoryResponseDTO, ServiceRequestResponseDTO } from '../models/api.models';
import { OrdersApiService } from '../services/orders-api.service';
import {
  STATUS_CSS_CLASS,
  STATUS_ICONS,
  STATUS_LABELS,
  extractApiErrors,
  formatDateTime,
  formatMxn,
  formatPerformer,
  translateBackendMessage,
} from '../utils/domain.utils';

export interface OrderDetailData {
  order: ServiceRequestResponseDTO;
}

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="detail-container">
      <header class="detail-header">
        <div>
          <span class="detail-eyebrow">Folio de recolección</span>
          <h2 class="folio-code detail-folio">{{ order.folio }}</h2>
        </div>
        <button
          mat-icon-button
          type="button"
          aria-label="Cerrar detalle"
          (click)="close()"
          class="close-btn"
        >
          <mat-icon>close</mat-icon>
        </button>
      </header>

      <section class="summary-card utch-card">
        <div class="summary-row">
          <div>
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
              <div class="summary-title">{{ order.categoryName || 'Producto' }}</div>
            }
            @if (order.description && order.description !== 'Recolección en barra') {
              <p class="order-general-note">Nota: {{ order.description }}</p>
            }
            <div class="summary-meta">
              <mat-icon aria-hidden="true">storefront</mat-icon>
              <span>{{ order.assignedArea || 'Barra asignada' }}</span>
            </div>
          </div>
          <span class="status-badge" [class]="statusClass(order.status)">
            <mat-icon aria-hidden="true">{{ statusIcon(order.status) }}</mat-icon>
            {{ statusLabel(order.status) }}
          </span>
        </div>

        <div class="summary-footer">
          <span>Registrado: {{ formatDate(order.createdAt) }}</span>
          @if (order.studentIdNumber) {
            <span>Matrícula: <code class="folio-code">{{ order.studentIdNumber }}</code></span>
          }
        </div>

        @if (order.totalAmount !== null && order.totalAmount !== undefined) {
          <div class="cash-summary-box">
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
      </section>

      <section class="timeline-section">
        <h3 class="section-heading">Historial del pedido</h3>

        @if (loading()) {
          <div class="loading-row">
            <mat-spinner diameter="24"></mat-spinner>
            <span>Cargando trazabilidad...</span>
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
        } @else if (history().length === 0) {
          <p class="empty-history">Sin movimientos registrados aún.</p>
        } @else {
          <ol class="timeline-list">
            @for (item of history(); track item.id) {
              <li class="timeline-item">
                <span class="timeline-dot" [class.dot-active]="item.newStatus === 'ATTENDED'"></span>
                <div class="timeline-content">
                  <div class="timeline-top">
                    <span class="status-badge" [class]="statusClass(item.newStatus)">
                      <mat-icon aria-hidden="true">{{ statusIcon(item.newStatus) }}</mat-icon>
                      {{ statusLabel(item.newStatus) }}
                    </span>
                    <time class="timeline-time">{{ formatDate(item.changedAt) }}</time>
                  </div>
                  @if (item.comment) {
                    <p class="timeline-comment">{{ formatComment(item.comment) }}</p>
                  }
                  <div class="timeline-actor">{{ formatActor(item.performedBy) }}</div>
                </div>
              </li>
            }
          </ol>
        }
      </section>
    </div>
  `,
  styles: `
    .detail-container {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 20px;
      max-inline-size: 540px;
      width: 100%;
    }

    .detail-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }

    .detail-eyebrow {
      display: block;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--utch-text-muted);
      margin-bottom: 2px;
    }

    .detail-folio {
      font-size: 1.25rem;
      font-weight: 600;
      color: var(--utch-green-text);
    }

    .close-btn {
      color: var(--utch-text-muted);
    }

    .summary-card {
      padding: 14px 16px;
      background-color: var(--utch-bg);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .summary-row {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .summary-title {
      font-size: 1rem;
      font-weight: 600;
      color: var(--utch-text);
    }

    .summary-meta {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.85rem;
      color: var(--utch-text-muted);
      margin-top: 4px;
    }

    .summary-meta mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .summary-footer {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      padding-top: 10px;
      border-top: 1px solid var(--utch-border);
      font-size: 0.8rem;
      color: var(--utch-text-muted);
    }

    .section-heading {
      font-size: 0.9rem;
      font-weight: 600;
      color: var(--utch-text-muted);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 12px;
    }

    .loading-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 0;
      color: var(--utch-text-muted);
      font-size: 0.9rem;
    }

    .empty-history {
      color: var(--utch-text-muted);
      font-size: 0.9rem;
      margin: 0;
    }

    .timeline-list {
      list-style: none;
      margin: 0;
      padding: 0 0 0 8px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      border-left: 1px solid var(--utch-border-strong);
      max-block-size: 46dvh;
      overflow-y: auto;
    }

    .timeline-item {
      position: relative;
      padding-left: 16px;
    }

    .timeline-dot {
      position: absolute;
      left: -5px;
      top: 6px;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background-color: var(--utch-border-strong);
      border: 2px solid var(--utch-surface);
    }

    .timeline-dot.dot-active {
      background-color: var(--utch-green-text);
    }

    .timeline-content {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .timeline-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .timeline-time {
      font-size: 0.78rem;
      color: var(--utch-text-muted);
    }

    .timeline-comment {
      margin: 0;
      font-size: 0.88rem;
      color: var(--utch-text);
    }

    .timeline-actor {
      font-size: 0.78rem;
      color: var(--utch-text-muted);
    }
  `,
})
export class OrderDetailComponent implements OnInit {
  private readonly ordersApi = inject(OrdersApiService);
  private readonly dialogRef = inject(MatDialogRef<OrderDetailComponent>, { optional: true });
  private readonly sheetRef = inject(MatBottomSheetRef<OrderDetailComponent>, { optional: true });

  readonly order: ServiceRequestResponseDTO;
  readonly history = signal<RequestHistoryResponseDTO[]>([]);
  readonly loading = signal(true);
  readonly errors = signal<string[]>([]);

  constructor(
    @Optional() @Inject(MAT_DIALOG_DATA) dialogData: OrderDetailData | null,
    @Optional() @Inject(MAT_BOTTOM_SHEET_DATA) sheetData: OrderDetailData | null
  ) {
    const data = dialogData ?? sheetData;
    if (!data) {
      throw new Error('OrderDetailComponent requiere datos del pedido.');
    }
    this.order = data.order;
  }

  ngOnInit(): void {
    this.ordersApi.getOrderHistory(this.order.id).subscribe({
      next: (items) => {
        this.history.set(items);
        this.loading.set(false);
      },
      error: (err) => {
        this.errors.set(extractApiErrors(err));
        this.loading.set(false);
      },
    });
  }

  close(): void {
    this.dialogRef?.close();
    this.sheetRef?.dismiss();
  }

  statusLabel = (s: ServiceRequestResponseDTO['status']) => STATUS_LABELS[s];
  statusIcon = (s: ServiceRequestResponseDTO['status']) => STATUS_ICONS[s];
  statusClass = (s: ServiceRequestResponseDTO['status']) => STATUS_CSS_CLASS[s];
  formatDate = (iso: string) => formatDateTime(iso);
  formatPrice = (amount: number | null | undefined) => formatMxn(amount);
  formatActor = (actor: string) => formatPerformer(actor);
  formatComment = (comment: string) => translateBackendMessage(comment);
}
