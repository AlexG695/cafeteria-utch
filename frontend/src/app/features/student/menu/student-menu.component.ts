import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ServiceCategoryResponseDTO } from '../../../core/models/api.models';
import { CartService } from '../../../core/services/cart.service';
import { CatalogApiService } from '../../../core/services/catalog-api.service';
import { extractApiErrors, formatMxn, getProductFallbackIcon } from '../../../core/utils/domain.utils';

@Component({
  selector: 'app-student-menu',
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
          <h1>Menú</h1>
          <p class="page-subtitle">
            Agrega productos a tu carrito y confirma cuando estés listo para recoger en barra.
          </p>
        </div>
        <div class="header-actions">
          @if (cartCount() > 0) {
            <a mat-flat-button routerLink="/estudiante/carrito" class="btn-utch-primary">
              <mat-icon aria-hidden="true">shopping_cart</mat-icon>
              Ir al carrito ({{ cartCount() }})
            </a>
          }
          <button
            mat-stroked-button
            type="button"
            class="btn-utch-outline"
            [disabled]="loading()"
            (click)="loadMenu()"
          >
            <mat-icon aria-hidden="true">refresh</mat-icon>
            Actualizar
          </button>
        </div>
      </header>

      <div class="filters-bar">
        <mat-form-field appearance="outline" class="search-field" subscriptSizing="dynamic">
          <mat-label>Buscar producto o barra</mat-label>
          <input
            matInput
            type="search"
            [value]="searchQuery()"
            (input)="onSearch($event)"
            placeholder="Ej. burrito, quesadilla, café, horchata..."
          />
          <mat-icon matPrefix aria-hidden="true">search</mat-icon>
          @if (searchQuery()) {
            <button
              mat-icon-button
              matSuffix
              type="button"
              aria-label="Limpiar búsqueda"
              (click)="searchQuery.set('')"
            >
              <mat-icon>close</mat-icon>
            </button>
          }
        </mat-form-field>

        @if (areas().length > 1) {
          <div class="area-chips" role="group" aria-label="Filtrar por barra">
            <button
              type="button"
              class="filter-chip"
              [class.chip-active]="selectedArea() === 'ALL'"
              (click)="selectedArea.set('ALL')"
            >
              Todas las barras
            </button>
            @for (area of areas(); track area) {
              <button
                type="button"
                class="filter-chip"
                [class.chip-active]="selectedArea() === area"
                (click)="selectedArea.set(area)"
              >
                {{ area }}
              </button>
            }
          </div>
        }
      </div>

      @if (loading()) {
        <div class="loading-box utch-card">
          <mat-spinner diameter="28"></mat-spinner>
          <span>Cargando productos disponibles...</span>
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
      } @else if (categories().length === 0) {
        <div class="utch-empty-state">
          <mat-icon aria-hidden="true">restaurant_menu</mat-icon>
          <div>No hay productos disponibles en este momento.</div>
        </div>
      } @else if (filteredCategories().length === 0) {
        <div class="utch-empty-state">
          <mat-icon aria-hidden="true">search_off</mat-icon>
          <div>No se encontraron productos que coincidan con tu búsqueda.</div>
        </div>
      } @else {
        <div class="menu-grid">
          @for (item of filteredCategories(); track item.id) {
            @let qty = cartService.getItemQuantity(item.id);
            <article
              class="product-card utch-card-interactive"
              [class.product-in-cart]="qty > 0"
            >
              <div class="product-media">
                @if (item.imageUrl && !failedImageIds().has(item.id)) {
                  <img
                    [src]="item.imageUrl"
                    [alt]="item.name"
                    loading="lazy"
                    class="product-media-img"
                    (error)="markImageFailed(item.id)"
                  />
                } @else {
                  <div class="product-media-placeholder" aria-hidden="true">
                    <mat-icon>{{ fallbackIcon(item.name, item.responsibleAreaName) }}</mat-icon>
                  </div>
                }
              </div>

              <div class="product-inner">
                <div class="product-body">
                  <div class="card-top-row">
                    <span class="area-tag">
                      <mat-icon aria-hidden="true">storefront</mat-icon>
                      {{ item.responsibleAreaName || 'Barra principal' }}
                    </span>
                    <span class="price-tag">{{ formatPrice(item.price) }} MXN</span>
                  </div>
                  <div class="title-row">
                    <h2 class="product-title">{{ item.name }}</h2>
                    @if (qty > 0) {
                      <span class="in-cart-pill">En carrito</span>
                    }
                  </div>
                  <p class="product-description">
                    {{ item.description || 'Disponible para preparación y recolección en barra.' }}
                  </p>
                </div>

                <div class="product-footer">
                  @if (qty === 0) {
                    <button
                      mat-flat-button
                      type="button"
                      class="btn-utch-primary order-btn"
                      (click)="addToCart(item)"
                    >
                      <mat-icon aria-hidden="true">add_shopping_cart</mat-icon>
                      Agregar al carrito
                    </button>
                  } @else {
                    <div class="stepper-row">
                      <button
                        mat-stroked-button
                        type="button"
                        class="btn-utch-outline stepper-btn"
                        aria-label="Disminuir cantidad"
                        (click)="decrement(item.id, qty)"
                      >
                        <mat-icon aria-hidden="true">remove</mat-icon>
                      </button>
                      <span class="stepper-qty" aria-live="polite">{{ qty }}</span>
                      <button
                        mat-flat-button
                        type="button"
                        class="btn-utch-primary stepper-btn"
                        aria-label="Aumentar cantidad"
                        (click)="increment(item)"
                      >
                        <mat-icon aria-hidden="true">add</mat-icon>
                      </button>
                    </div>
                  }
                </div>
              </div>
            </article>
          }
        </div>
      }

      @if (cartCount() > 0) {
        <aside class="cart-banner utch-card" aria-label="Resumen de carrito">
          <div class="cart-banner-text">
            <strong>{{ cartCount() }} {{ cartCount() === 1 ? 'artículo' : 'artículos' }} en tu carrito</strong>
            <span>Revisa cantidades o agrega notas antes de enviar a barra.</span>
          </div>
          <a mat-flat-button routerLink="/estudiante/carrito" class="btn-utch-primary">
            <mat-icon aria-hidden="true">shopping_cart</mat-icon>
            Ver carrito
          </a>
        </aside>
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

    .filters-bar {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .search-field {
      max-inline-size: 460px;
      width: 100%;
    }

    .area-chips {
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

    .menu-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 16px;
    }

    .product-card {
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .product-card.product-in-cart {
      border-color: var(--utch-green);
    }

    .product-inner {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 16px;
      padding: 16px 18px 18px;
      flex: 1;
    }

    .product-body {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .card-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .title-row {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
    }

    .area-tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--utch-green-text);
    }

    .area-tag mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .in-cart-pill {
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--utch-green-text);
      background-color: var(--utch-green-subtle);
      border: 1px solid var(--utch-green);
      border-radius: 999px;
      padding: 2px 8px;
    }

    .product-title {
      font-size: 1.08rem;
      font-weight: 600;
    }

    .product-description {
      margin: 0;
      font-size: 0.88rem;
      color: var(--utch-text-muted);
    }

    .product-footer {
      padding-top: 12px;
      border-top: 1px solid var(--utch-border);
    }

    .order-btn {
      width: 100%;
    }

    .stepper-row {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 10px;
    }

    .stepper-btn {
      min-inline-size: 44px;
    }

    .stepper-qty {
      min-inline-size: 32px;
      text-align: center;
      font-size: 1rem;
      font-weight: 700;
      color: var(--utch-text);
    }

    .cart-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 16px 18px;
      border-color: var(--utch-green);
      flex-wrap: wrap;
    }

    .cart-banner-text {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .cart-banner-text strong {
      font-size: 0.96rem;
      color: var(--utch-text);
    }

    .cart-banner-text span {
      font-size: 0.84rem;
      color: var(--utch-text-muted);
    }
  `,
})
export class StudentMenuComponent implements OnInit {
  private readonly catalogApi = inject(CatalogApiService);
  readonly cartService = inject(CartService);
  private readonly snackBar = inject(MatSnackBar);

  readonly categories = signal<ServiceCategoryResponseDTO[]>([]);
  readonly failedImageIds = signal<Set<number>>(new Set());
  readonly loading = signal(true);
  readonly errors = signal<string[]>([]);
  readonly searchQuery = signal('');
  readonly selectedArea = signal('ALL');
  readonly cartCount = this.cartService.totalItems;

  readonly areas = computed(() => {
    const names = new Set<string>();
    for (const item of this.categories()) {
      if (item.responsibleAreaName) {
        names.add(item.responsibleAreaName);
      }
    }
    return Array.from(names).sort();
  });

  readonly filteredCategories = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const area = this.selectedArea();

    return this.categories().filter((item) => {
      if (area !== 'ALL' && item.responsibleAreaName !== area) {
        return false;
      }
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        (item.description ?? '').toLowerCase().includes(query) ||
        (item.responsibleAreaName ?? '').toLowerCase().includes(query)
      );
    });
  });

  ngOnInit(): void {
    this.loadMenu();
  }

  loadMenu(): void {
    this.loading.set(true);
    this.errors.set([]);

    this.catalogApi.getActiveCategories().subscribe({
      next: (items) => {
        this.categories.set(items);
        this.cartService.syncPrices(items);
        this.failedImageIds.set(new Set());
        this.loading.set(false);
      },
      error: (err) => {
        this.errors.set(extractApiErrors(err));
        this.loading.set(false);
      },
    });
  }

  onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  markImageFailed(categoryId: number): void {
    this.failedImageIds.update((current) => {
      const next = new Set(current);
      next.add(categoryId);
      return next;
    });
  }

  fallbackIcon(name: string, areaName: string | null): string {
    return getProductFallbackIcon(name, areaName);
  }

  formatPrice = (price: number | null | undefined) => formatMxn(price);

  addToCart(category: ServiceCategoryResponseDTO): void {
    this.cartService.addItem(category, 1);
    this.snackBar.open(`${category.name} agregado al carrito`, 'Cerrar', {
      duration: 2200,
    });
  }

  increment(category: ServiceCategoryResponseDTO): void {
    this.cartService.addItem(category, 1);
  }

  decrement(categoryId: number, currentQty: number): void {
    this.cartService.updateQuantity(categoryId, currentQty - 1);
  }
}
