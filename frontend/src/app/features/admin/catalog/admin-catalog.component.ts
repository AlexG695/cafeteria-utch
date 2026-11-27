import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { forkJoin } from 'rxjs';
import { AreaResponseDTO, ServiceCategoryResponseDTO } from '../../../core/models/api.models';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { extractApiErrors, formatMxn, getProductFallbackIcon } from '../../../core/utils/domain.utils';
import { AreaDialogComponent } from './area-dialog.component';
import { CategoryDialogComponent } from './category-dialog.component';

@Component({
  selector: 'app-admin-catalog',
  standalone: true,
  imports: [
    MatTabsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatSnackBarModule,
  ],
  template: `
    <section class="page-stack">
      <header class="page-header">
        <div>
          <h1>Productos y barras</h1>
          <p class="page-subtitle">
            Administra los productos del menú y las barras de preparación de la cafetería.
          </p>
        </div>

        <button
          mat-stroked-button
          type="button"
          class="btn-utch-outline"
          [disabled]="loading()"
          (click)="loadAll()"
        >
          <mat-icon aria-hidden="true">refresh</mat-icon>
          Actualizar
        </button>
      </header>

      @if (loading()) {
        <div class="loading-box utch-card">
          <mat-spinner diameter="28"></mat-spinner>
          <span>Cargando productos y barras desde el servidor...</span>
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
      } @else {
        <mat-tab-group animationDuration="0ms" class="catalog-tabs">
          <mat-tab label="Productos">
            <div class="tab-panel">
              <div class="tab-toolbar">
                <mat-form-field appearance="outline" class="search-field" subscriptSizing="dynamic">
                  <mat-label>Buscar producto</mat-label>
                  <input
                    matInput
                    type="search"
                    [value]="searchQuery()"
                    (input)="onSearch($event)"
                    placeholder="Nombre, barra o descripción"
                  />
                  <mat-icon matPrefix aria-hidden="true">search</mat-icon>
                </mat-form-field>

                <button
                  mat-flat-button
                  type="button"
                  class="btn-utch-primary"
                  [disabled]="areas().length === 0"
                  (click)="openNewCategory()"
                >
                  <mat-icon aria-hidden="true">add</mat-icon>
                  Nuevo producto
                </button>
              </div>

              @if (categories().length === 0) {
                <div class="utch-empty-state">
                  <mat-icon aria-hidden="true">inventory_2</mat-icon>
                  <div>Aún no hay productos registrados en la cafetería.</div>
                </div>
              } @else if (filteredCategories().length === 0) {
                <div class="utch-empty-state">
                  <mat-icon aria-hidden="true">search_off</mat-icon>
                  <div>No hay productos que coincidan con el filtro.</div>
                </div>
              } @else {
                <div class="catalog-grid">
                  @for (cat of filteredCategories(); track cat.id) {
                    <article class="catalog-card utch-card">
                      <div class="product-media">
                        @if (cat.imageUrl && !failedImageIds().has(cat.id)) {
                          <img
                            [src]="cat.imageUrl"
                            [alt]="cat.name"
                            loading="lazy"
                            class="product-media-img"
                            (error)="markImageFailed(cat.id)"
                          />
                        } @else {
                          <div class="product-media-placeholder" aria-hidden="true">
                            <mat-icon>{{ fallbackIcon(cat.name, cat.responsibleAreaName) }}</mat-icon>
                          </div>
                        }
                      </div>

                      <div class="card-content">
                        <div class="card-header">
                          <div>
                            <span class="area-pill">
                              <mat-icon aria-hidden="true">storefront</mat-icon>
                              {{ cat.responsibleAreaName || 'Sin barra' }}
                            </span>
                            <h2>{{ cat.name }}</h2>
                            <div class="price-tag admin-price">{{ formatPrice(cat.price) }} MXN</div>
                          </div>
                          <span
                            class="status-badge"
                            [class.status-attended]="cat.active"
                            [class.status-closed]="!cat.active"
                          >
                            {{ cat.active ? 'Activo' : 'Inactivo' }}
                          </span>
                        </div>
                        <p class="card-desc">{{ cat.description || 'Sin descripción registrada.' }}</p>
                        <div class="card-footer">
                          <span class="card-id">ID: <code class="folio-code">{{ cat.id }}</code></span>
                          <button
                            mat-stroked-button
                            type="button"
                            class="btn-utch-outline edit-btn"
                            [disabled]="areas().length === 0"
                            (click)="openEditCategory(cat)"
                          >
                            <mat-icon aria-hidden="true">edit</mat-icon>
                            Editar
                          </button>
                        </div>
                      </div>
                    </article>
                  }
                </div>
              }
            </div>
          </mat-tab>

          <mat-tab label="Barras">
            <div class="tab-panel">
              <div class="tab-toolbar">
                <span class="count-label">{{ areas().length }} barras registradas</span>
                <button
                  mat-flat-button
                  type="button"
                  class="btn-utch-primary"
                  (click)="openNewArea()"
                >
                  <mat-icon aria-hidden="true">add</mat-icon>
                  Nueva barra
                </button>
              </div>

              @if (areas().length === 0) {
                <div class="utch-empty-state">
                  <mat-icon aria-hidden="true">storefront</mat-icon>
                  <div>Aún no hay barras registradas.</div>
                </div>
              } @else {
                <div class="catalog-grid">
                  @for (area of areas(); track area.id) {
                    <article class="area-card utch-card">
                      <div class="card-header">
                        <h2>{{ area.name }}</h2>
                        <span class="status-badge status-registered">ID {{ area.id }}</span>
                      </div>
                      <p class="card-desc">{{ area.description || 'Sin descripción.' }}</p>
                    </article>
                  }
                </div>
              }
            </div>
          </mat-tab>
        </mat-tab-group>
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

    .loading-box {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 24px;
      color: var(--utch-text-muted);
    }

    .tab-panel {
      display: flex;
      flex-direction: column;
      gap: 18px;
      padding-top: 18px;
    }

    .tab-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .search-field {
      flex: 1;
      min-inline-size: 220px;
      max-inline-size: 420px;
    }

    .count-label {
      font-size: 0.9rem;
      color: var(--utch-text-muted);
    }

    .catalog-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
      gap: 16px;
    }

    .catalog-card {
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .card-content {
      padding: 16px 18px 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      flex: 1;
    }

    .area-card {
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .card-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }

    .card-header h2 {
      font-size: 1.04rem;
      font-weight: 600;
      margin-top: 4px;
    }

    .admin-price {
      margin-top: 4px;
    }

    .area-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--utch-green-text);
    }

    .area-pill mat-icon {
      font-size: 15px;
      width: 15px;
      height: 15px;
    }

    .card-desc {
      margin: 0;
      font-size: 0.87rem;
      color: var(--utch-text-muted);
      flex: 1;
    }

    .card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-top: 10px;
      border-top: 1px solid var(--utch-border);
    }

    .card-id {
      font-size: 0.78rem;
      color: var(--utch-text-muted);
    }

    .edit-btn {
      min-block-size: 36px;
    }
  `,
})
export class AdminCatalogComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly categories = signal<ServiceCategoryResponseDTO[]>([]);
  readonly areas = signal<AreaResponseDTO[]>([]);
  readonly failedImageIds = signal<Set<number>>(new Set());
  readonly loading = signal(true);
  readonly errors = signal<string[]>([]);
  readonly searchQuery = signal('');

  readonly filteredCategories = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return this.categories();
    return this.categories().filter(
      (cat) =>
        cat.name.toLowerCase().includes(query) ||
        (cat.description ?? '').toLowerCase().includes(query) ||
        (cat.responsibleAreaName ?? '').toLowerCase().includes(query)
    );
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.errors.set([]);

    forkJoin({
      categories: this.adminApi.getAllCategories(),
      areas: this.adminApi.getAreas(),
    }).subscribe({
      next: ({ categories, areas }) => {
        this.categories.set(categories);
        this.areas.set(areas);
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

  openNewCategory(): void {
    this.dialog
      .open(CategoryDialogComponent, {
        data: { areas: this.areas() },
        width: '500px',
        maxWidth: '94vw',
      })
      .afterClosed()
      .subscribe((created?: ServiceCategoryResponseDTO) => {
        if (!created) return;
        this.loadAll();
        this.snackBar.open('Producto creado correctamente', 'Cerrar', { duration: 3500 });
      });
  }

  openEditCategory(category: ServiceCategoryResponseDTO): void {
    this.dialog
      .open(CategoryDialogComponent, {
        data: { areas: this.areas(), category },
        width: '500px',
        maxWidth: '94vw',
      })
      .afterClosed()
      .subscribe((updated?: ServiceCategoryResponseDTO) => {
        if (!updated) return;
        this.loadAll();
        this.snackBar.open('Producto actualizado correctamente', 'Cerrar', { duration: 3500 });
      });
  }

  openNewArea(): void {
    this.dialog
      .open(AreaDialogComponent, {
        width: '460px',
        maxWidth: '94vw',
      })
      .afterClosed()
      .subscribe((created?: AreaResponseDTO) => {
        if (!created) return;
        this.loadAll();
        this.snackBar.open(`Barra "${created.name}" creada correctamente`, 'Cerrar', {
          duration: 3500,
        });
      });
  }
}
