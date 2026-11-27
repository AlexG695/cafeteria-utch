import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CartItem, CartService } from '../../../core/services/cart.service';
import { OrdersApiService } from '../../../core/services/orders-api.service';
import { extractApiErrors, formatMxn } from '../../../core/utils/domain.utils';

type PaymentOption = 'EXACT' | 50 | 100 | 200 | 500 | 'CUSTOM';

@Component({
  selector: 'app-student-cart',
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  template: `
    <section class="page-stack">
      <header class="page-header">
        <div>
          <h1>Carrito</h1>
          <p class="page-subtitle">
            Revisa tus productos, indica con cuánto pagarás en efectivo y confirma tu pedido.
          </p>
        </div>

        <div class="header-actions">
          <a mat-stroked-button routerLink="/estudiante/menu" class="btn-utch-outline">
            <mat-icon aria-hidden="true">restaurant_menu</mat-icon>
            Seguir viendo el menú
          </a>
          @if (!isEmpty()) {
            <button
              mat-stroked-button
              type="button"
              class="btn-utch-outline danger-outline"
              [disabled]="submitting()"
              (click)="clear()"
            >
              <mat-icon aria-hidden="true">delete_sweep</mat-icon>
              Vaciar carrito
            </button>
          }
        </div>
      </header>

      @if (errors().length > 0) {
        <div class="utch-error-banner" role="alert">
          <mat-icon aria-hidden="true">error_outline</mat-icon>
          <div>
            @for (msg of errors(); track msg) {
              <div>{{ msg }}</div>
            }
          </div>
        </div>
      }

      @if (isEmpty()) {
        <div class="utch-empty-state">
          <mat-icon aria-hidden="true">shopping_cart</mat-icon>
          <div>Tu carrito está vacío. Agrega productos desde el menú para generar tu pedido.</div>
          <a mat-flat-button routerLink="/estudiante/menu" class="btn-utch-primary">
            <mat-icon aria-hidden="true">restaurant_menu</mat-icon>
            Ver menú
          </a>
        </div>
      } @else {
        <div class="cart-layout">
          <div class="items-column">
            @for (item of items(); track item.categoryId) {
              <article class="cart-item-card utch-card">
                <div class="item-top">
                  <div>
                    <span class="area-tag">
                      <mat-icon aria-hidden="true">storefront</mat-icon>
                      {{ item.responsibleAreaName || 'Barra principal' }}
                    </span>
                    <h2 class="item-title">{{ item.name }}</h2>
                    <div class="item-prices">
                      <span>{{ formatPrice(item.price) }} c/u</span>
                      <span class="price-tag">Subtotal: {{ formatPrice(itemSubtotal(item)) }}</span>
                    </div>
                  </div>

                  <button
                    mat-icon-button
                    type="button"
                    class="remove-btn"
                    aria-label="Quitar producto del carrito"
                    [disabled]="submitting()"
                    (click)="remove(item.categoryId)"
                  >
                    <mat-icon>delete_outline</mat-icon>
                  </button>
                </div>

                <div class="item-controls">
                  <div class="qty-group" role="group" [attr.aria-label]="'Cantidad de ' + item.name">
                    <button
                      mat-stroked-button
                      type="button"
                      class="btn-utch-outline qty-btn"
                      aria-label="Disminuir cantidad"
                      [disabled]="submitting()"
                      (click)="updateQty(item.categoryId, item.quantity - 1)"
                    >
                      <mat-icon aria-hidden="true">remove</mat-icon>
                    </button>
                    <span class="qty-value">{{ item.quantity }}</span>
                    <button
                      mat-stroked-button
                      type="button"
                      class="btn-utch-outline qty-btn"
                      aria-label="Aumentar cantidad"
                      [disabled]="submitting()"
                      (click)="updateQty(item.categoryId, item.quantity + 1)"
                    >
                      <mat-icon aria-hidden="true">add</mat-icon>
                    </button>
                  </div>

                  <mat-form-field
                    appearance="outline"
                    class="item-note-field"
                    subscriptSizing="dynamic"
                  >
                    <mat-label>Detalle del producto (opcional)</mat-label>
                    <input
                      matInput
                      type="text"
                      maxlength="250"
                      [value]="item.notes"
                      (input)="onItemNoteChange(item.categoryId, $event)"
                      placeholder="Ej. Sin cebolla, sin azúcar"
                    />
                  </mat-form-field>
                </div>
              </article>
            }
          </div>

          <aside class="summary-card utch-card" aria-label="Confirmación de pedido">
            <h2>Resumen del pedido</h2>

            <div class="cash-section">
              <span class="cash-section-title">Pago en efectivo al recoger</span>

              <div class="denomination-grid" role="group" aria-label="Selecciona con cuánto pagarás">
                <button
                  type="button"
                  class="denom-btn"
                  [class.denom-active]="paymentOption() === 'EXACT'"
                  [disabled]="submitting()"
                  (click)="selectPaymentOption('EXACT')"
                >
                  Pago exacto
                </button>
                @for (denom of denominations; track denom) {
                  <button
                    type="button"
                    class="denom-btn"
                    [class.denom-active]="paymentOption() === denom"
                    [disabled]="submitting() || denom < totalAmount()"
                    (click)="selectPaymentOption(denom)"
                  >
                    {{ '$' + denom }}
                  </button>
                }
                <button
                  type="button"
                  class="denom-btn"
                  [class.denom-active]="paymentOption() === 'CUSTOM'"
                  [disabled]="submitting()"
                  (click)="selectPaymentOption('CUSTOM')"
                >
                  Otro monto
                </button>
              </div>

              @if (paymentOption() === 'CUSTOM') {
                <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
                  <mat-label>¿Con cuánto vas a pagar? (MXN)</mat-label>
                  <input
                    matInput
                    type="number"
                    min="0"
                    step="1"
                    [value]="customAmountInput()"
                    (input)="onCustomAmountInput($event)"
                    placeholder="Ej. 150"
                  />
                  <span matTextPrefix>$&nbsp;</span>
                </mat-form-field>
              }

              @if (paymentValidationError()) {
                <div class="payment-warning" role="alert">
                  <mat-icon aria-hidden="true">warning_amber</mat-icon>
                  <span>{{ paymentValidationError() }}</span>
                </div>
              }
            </div>

            <div class="cash-summary-box">
              <div class="cash-summary-row">
                <span>Artículos ({{ totalItems() }})</span>
                <strong>{{ formatPrice(totalAmount()) }} MXN</strong>
              </div>
              <div class="cash-summary-row">
                <span>Paga con</span>
                <strong>
                  {{ resolvedPaymentAmount() !== null ? formatPrice(resolvedPaymentAmount()) + ' MXN' : '—' }}
                </strong>
              </div>
              <div class="cash-summary-row cash-summary-total">
                <span>Cambio a recibir</span>
                <strong
                  [class.change-highlight]="changeAmount() > 0"
                  [class.change-exact]="changeAmount() === 0 && !paymentValidationError()"
                >
                  {{
                    paymentValidationError()
                      ? '—'
                      : changeAmount() === 0
                        ? 'Pago exacto ($0.00)'
                        : formatPrice(changeAmount()) + ' MXN'
                  }}
                </strong>
              </div>
            </div>

            <div class="quick-notes">
              <span class="notes-label">Opciones rápidas</span>
              <div class="chips-row">
                @for (preset of quickNotes; track preset) {
                  <button
                    type="button"
                    class="note-chip"
                    [disabled]="submitting()"
                    (click)="appendGeneralNote(preset)"
                  >
                    {{ preset }}
                  </button>
                }
              </div>
            </div>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Notas generales o hora de recolección (opcional)</mat-label>
              <textarea
                matInput
                rows="3"
                maxlength="1000"
                [value]="generalNotes()"
                (input)="onGeneralNotesChange($event)"
                placeholder="Ej. Paso a recoger a las 11:30, todo para llevar"
              ></textarea>
              <mat-hint align="end">{{ generalNotes().length }} / 1000</mat-hint>
            </mat-form-field>

            <button
              mat-flat-button
              type="button"
              class="btn-utch-primary confirm-btn"
              [disabled]="submitting() || isEmpty() || Boolean(paymentValidationError())"
              (click)="confirmOrder()"
            >
              @if (submitting()) {
                <mat-spinner diameter="18"></mat-spinner>
                <span>Enviando pedido...</span>
              } @else {
                <ng-container>
                  <mat-icon aria-hidden="true">check_circle</mat-icon>
                  <span>Confirmar pedido</span>
                </ng-container>
              }
            </button>
          </aside>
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

    .danger-outline.mat-mdc-outlined-button {
      --mdc-outlined-button-outline-color: var(--utch-danger-border);
      --mdc-outlined-button-label-text-color: var(--utch-danger-text);
      --mat-outlined-button-outline-color: var(--utch-danger-border);
      --mat-outlined-button-label-text-color: var(--utch-danger-text);
    }

    .cart-layout {
      display: grid;
      grid-template-columns: 1fr;
      gap: 20px;
      align-items: start;
    }

    @media (min-width: 960px) {
      .cart-layout {
        grid-template-columns: 1.4fr 1fr;
      }
    }

    .items-column {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .cart-item-card {
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .item-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }

    .area-tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--utch-green-text);
      margin-bottom: 4px;
    }

    .area-tag mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .item-title {
      font-size: 1.05rem;
      font-weight: 600;
    }

    .item-prices {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 14px;
      margin-top: 6px;
      font-size: 0.85rem;
      color: var(--utch-text-muted);
    }

    .remove-btn {
      color: var(--utch-danger-text);
    }

    .item-controls {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    @media (min-width: 600px) {
      .item-controls {
        flex-direction: row;
        align-items: center;
      }
    }

    .qty-group {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .qty-btn {
      min-inline-size: 40px;
      padding: 0 8px;
    }

    .qty-value {
      min-inline-size: 28px;
      text-align: center;
      font-weight: 700;
      font-size: 1rem;
    }

    .item-note-field {
      flex: 1;
    }

    .summary-card {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .summary-card h2 {
      font-size: 1.15rem;
      font-weight: 700;
    }

    .cash-section {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .cash-section-title {
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--utch-text);
    }

    .denomination-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }

    .denom-btn {
      appearance: none;
      background-color: var(--utch-bg);
      border: 1px solid var(--utch-border);
      color: var(--utch-text);
      border-radius: 8px;
      padding: 8px 6px;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
      min-block-size: var(--target-size);
      text-align: center;
    }

    .denom-btn:hover:not(:disabled) {
      border-color: var(--utch-border-strong);
    }

    .denom-btn.denom-active {
      background-color: var(--utch-green-subtle);
      border-color: var(--utch-green);
      color: var(--utch-green-text);
    }

    .denom-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .payment-warning {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 10px 12px;
      border-radius: 8px;
      background-color: var(--utch-danger-bg);
      border: 1px solid var(--utch-danger-border);
      color: var(--utch-danger-text);
      font-size: 0.82rem;
    }

    .payment-warning mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      flex-shrink: 0;
    }

    .cash-summary-total {
      padding-top: 6px;
      border-top: 1px solid var(--utch-border);
    }

    .quick-notes {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .notes-label {
      font-size: 0.78rem;
      color: var(--utch-text-muted);
    }

    .chips-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .note-chip {
      appearance: none;
      background-color: var(--utch-bg);
      border: 1px solid var(--utch-border);
      color: var(--utch-text);
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 0.78rem;
      cursor: pointer;
      min-block-size: 32px;
    }

    .note-chip:hover {
      border-color: var(--utch-green);
      color: var(--utch-green-text);
    }

    .full-width {
      width: 100%;
    }

    .confirm-btn {
      width: 100%;
      min-block-size: 46px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
  `,
})
export class StudentCartComponent {
  private readonly cartService = inject(CartService);
  private readonly ordersApi = inject(OrdersApiService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  readonly items = this.cartService.items;
  readonly generalNotes = this.cartService.generalNotes;
  readonly totalItems = this.cartService.totalItems;
  readonly totalAmount = this.cartService.totalAmount;
  readonly isEmpty = this.cartService.isEmpty;

  readonly denominations = [50, 100, 200, 500] as const;
  readonly paymentOption = signal<PaymentOption>('EXACT');
  readonly customAmountInput = signal<string>('');

  readonly submitting = signal(false);
  readonly errors = signal<string[]>([]);

  readonly quickNotes = ['Paso en 15 minutos', 'Para llevar', 'Sin cubiertos desechables'];

  readonly resolvedPaymentAmount = computed<number | null>(() => {
    const option = this.paymentOption();
    const total = this.totalAmount();
    if (option === 'EXACT') return total;
    if (typeof option === 'number') return option;

    const raw = this.customAmountInput().trim();
    if (!raw) return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return Math.round(parsed * 100) / 100;
  });

  readonly paymentValidationError = computed<string | null>(() => {
    const option = this.paymentOption();
    const total = this.totalAmount();
    const payment = this.resolvedPaymentAmount();

    if (option === 'CUSTOM') {
      if (payment === null) {
        return 'Ingresa el monto con el que vas a pagar.';
      }
      if (payment < total) {
        return `El monto debe ser igual o mayor a ${formatMxn(total)}.`;
      }
    } else if (typeof option === 'number' && option < total) {
      return `El billete seleccionado es menor al total (${formatMxn(total)}).`;
    }

    return null;
  });

  readonly changeAmount = computed<number>(() => {
    const total = this.totalAmount();
    const payment = this.resolvedPaymentAmount();
    if (payment === null || payment < total) return 0;
    return Math.round((payment - total) * 100) / 100;
  });

  readonly Boolean = Boolean;

  constructor() {
    effect(() => {
      const total = this.totalAmount();
      const option = this.paymentOption();
      if (typeof option === 'number' && option < total) {
        this.paymentOption.set('EXACT');
      }
    });
  }

  formatPrice = (amount: number | null | undefined) => formatMxn(amount);
  itemSubtotal = (item: CartItem) => this.cartService.getItemSubtotal(item);

  selectPaymentOption(option: PaymentOption): void {
    this.paymentOption.set(option);
    if (option === 'CUSTOM' && !this.customAmountInput()) {
      const suggested = Math.ceil(this.totalAmount());
      this.customAmountInput.set(suggested > 0 ? String(suggested) : '');
    }
  }

  onCustomAmountInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.customAmountInput.set(input.value);
  }

  updateQty(categoryId: number, qty: number): void {
    this.cartService.updateQuantity(categoryId, qty);
  }

  remove(categoryId: number): void {
    this.cartService.removeItem(categoryId);
  }

  clear(): void {
    this.cartService.clearCart();
    this.paymentOption.set('EXACT');
    this.customAmountInput.set('');
    this.errors.set([]);
  }

  onItemNoteChange(categoryId: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.cartService.updateItemNotes(categoryId, input.value);
  }

  onGeneralNotesChange(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    this.cartService.setGeneralNotes(textarea.value);
  }

  appendGeneralNote(note: string): void {
    const current = this.generalNotes().trim();
    const next = current ? `${current}. ${note}` : note;
    this.cartService.setGeneralNotes(next);
  }

  confirmOrder(): void {
    const currentItems = this.items();
    if (currentItems.length === 0 || this.paymentValidationError()) return;

    const cartTotal = this.totalAmount();
    const payment = this.resolvedPaymentAmount() ?? cartTotal;
    const generalNote = this.generalNotes().trim();

    this.submitting.set(true);
    this.errors.set([]);

    this.ordersApi
      .createOrder({
        items: currentItems.map((item) => ({
          categoryId: item.categoryId,
          quantity: item.quantity,
          notes: item.notes.trim() || undefined,
        })),
        description: generalNote ? generalNote.slice(0, 1000) : 'Recolección en barra',
        totalAmount: cartTotal,
        paymentAmount: payment,
      })
      .subscribe({
        next: (createdOrder) => {
          this.submitting.set(false);
          this.cartService.clearCart();
          this.paymentOption.set('EXACT');
          this.customAmountInput.set('');

          this.snackBar.open(`Pedido confirmado — Folio: ${createdOrder.folio}`, 'Mis pedidos', {
            duration: 6000,
          });
          void this.router.navigate(['/estudiante/pedidos']);
        },
        error: (err) => {
          this.submitting.set(false);
          this.errors.set(extractApiErrors(err));
        },
      });
  }
}
