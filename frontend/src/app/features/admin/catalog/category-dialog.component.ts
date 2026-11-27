import { Component, Inject, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { AreaResponseDTO, ServiceCategoryResponseDTO } from '../../../core/models/api.models';
import { AdminApiService } from '../../../core/services/admin-api.service';
import {
  compressImageFileToDataUrl,
  extractApiErrors,
  notBlankValidator,
} from '../../../core/utils/domain.utils';

export interface CategoryDialogData {
  areas: AreaResponseDTO[];
  category?: ServiceCategoryResponseDTO;
}

@Component({
  selector: 'app-category-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="dialog-container">
      <header class="dialog-header">
        <h2>{{ isEditMode ? 'Editar producto' : 'Nuevo producto del menú' }}</h2>
        <button mat-icon-button type="button" aria-label="Cerrar" (click)="dialogRef.close()">
          <mat-icon>close</mat-icon>
        </button>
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

      <form [formGroup]="form" (ngSubmit)="submit()" class="dialog-form" novalidate>
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Nombre del producto o combo</mat-label>
          <input
            matInput
            type="text"
            maxlength="255"
            formControlName="name"
            placeholder="Ej. Burrito de deshebrada"
            required
          />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <mat-error>El nombre del producto es obligatorio</mat-error>
          }
        </mat-form-field>

        <div class="form-row-two">
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Barra responsable</mat-label>
            <mat-select formControlName="areaId" required>
              @for (area of areas; track area.id) {
                <mat-option [value]="area.id">{{ area.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Precio (MXN)</mat-label>
            <input
              matInput
              type="number"
              min="0"
              step="0.50"
              formControlName="price"
              placeholder="0.00"
              required
            />
            <span matTextPrefix>$&nbsp;</span>
            @if (form.controls.price.touched && form.controls.price.hasError('required')) {
              <mat-error>El precio es obligatorio</mat-error>
            } @else if (form.controls.price.touched && form.controls.price.hasError('min')) {
              <mat-error>El precio no puede ser negativo</mat-error>
            }
          </mat-form-field>
        </div>

        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Descripción</mat-label>
          <textarea
            matInput
            rows="2"
            maxlength="255"
            formControlName="description"
            placeholder="Ingredientes, tamaño o detalles de preparación"
          ></textarea>
        </mat-form-field>

        <section class="photo-section">
          <div class="photo-header">
            <span class="photo-label">Foto del producto (opcional)</span>
            <div class="photo-buttons">
              <input
                #fileInput
                type="file"
                accept="image/*"
                class="hidden-file-input"
                (change)="onFileSelected($event)"
              />
              <button
                mat-stroked-button
                type="button"
                class="btn-utch-outline"
                [disabled]="compressing() || submitting()"
                (click)="fileInput.click()"
              >
                <mat-icon aria-hidden="true">upload</mat-icon>
                Subir imagen
              </button>
              @if (previewUrl()) {
                <button
                  mat-stroked-button
                  type="button"
                  class="btn-utch-outline remove-photo-btn"
                  [disabled]="submitting()"
                  (click)="clearPhoto(fileInput)"
                >
                  <mat-icon aria-hidden="true">delete_outline</mat-icon>
                  Quitar foto
                </button>
              }
            </div>
          </div>

          <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
            <mat-label>O pega un enlace de imagen (URL)</mat-label>
            <input
              matInput
              type="url"
              [value]="urlInputValue()"
              (input)="onUrlInput($event)"
              placeholder="https://ejemplo.com/producto.jpg"
            />
            <mat-icon matPrefix aria-hidden="true">link</mat-icon>
          </mat-form-field>

          @if (compressing()) {
            <div class="compressing-row">
              <mat-spinner diameter="18"></mat-spinner>
              <span>Optimizando imagen...</span>
            </div>
          } @else if (previewUrl()) {
            <div class="preview-box utch-card">
              @if (!previewFailed()) {
                <img
                  [src]="previewUrl()"
                  alt="Vista previa del producto"
                  class="preview-img"
                  (error)="previewFailed.set(true)"
                />
              } @else {
                <div class="preview-error">
                  <mat-icon aria-hidden="true">broken_image</mat-icon>
                  <span>No se pudo cargar la vista previa del enlace</span>
                </div>
              }
            </div>
          }
        </section>

        <mat-slide-toggle formControlName="active" color="primary">
          Visible en el menú de estudiantes
        </mat-slide-toggle>

        <div class="dialog-actions">
          <button
            mat-stroked-button
            type="button"
            class="btn-utch-outline"
            [disabled]="submitting() || compressing()"
            (click)="dialogRef.close()"
          >
            Cancelar
          </button>
          <button
            mat-flat-button
            type="submit"
            class="btn-utch-primary submit-btn"
            [disabled]="submitting() || compressing() || areas.length === 0"
          >
            @if (submitting()) {
              <mat-spinner diameter="18"></mat-spinner>
              <span>Guardando...</span>
            } @else {
              <span>{{ isEditMode ? 'Guardar cambios' : 'Crear producto' }}</span>
            }
          </button>
        </div>
      </form>
    </div>
  `,
  styles: `
    .dialog-container {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 20px;
      max-inline-size: 500px;
      width: 100%;
      max-block-size: 90dvh;
      overflow-y: auto;
    }

    .dialog-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .dialog-header h2 {
      font-size: 1.18rem;
      font-weight: 700;
    }

    .dialog-form {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .full-width {
      width: 100%;
    }

    .form-row-two {
      display: grid;
      grid-template-columns: 1fr;
      gap: 12px;
    }

    @media (min-width: 480px) {
      .form-row-two {
        grid-template-columns: 1.3fr 1fr;
      }
    }

    .photo-section {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 12px;
      background-color: var(--utch-bg);
      border: 1px solid var(--utch-border);
      border-radius: 10px;
    }

    .photo-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .photo-label {
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--utch-text);
    }

    .photo-buttons {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .hidden-file-input {
      display: none;
    }

    .remove-photo-btn.mat-mdc-outlined-button {
      --mdc-outlined-button-outline-color: var(--utch-danger-border);
      --mdc-outlined-button-label-text-color: var(--utch-danger-text);
      --mat-outlined-button-outline-color: var(--utch-danger-border);
      --mat-outlined-button-label-text-color: var(--utch-danger-text);
    }

    .compressing-row {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 0.84rem;
      color: var(--utch-text-muted);
    }

    .preview-box {
      width: 100%;
      aspect-ratio: 16 / 9;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: var(--utch-surface);
    }

    .preview-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .preview-error {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      font-size: 0.82rem;
      color: var(--utch-text-muted);
      padding: 12px;
      text-align: center;
    }

    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 4px;
    }

    .submit-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
  `,
})
export class CategoryDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly adminApi = inject(AdminApiService);
  readonly dialogRef = inject(MatDialogRef<CategoryDialogComponent, ServiceCategoryResponseDTO>);

  readonly areas: AreaResponseDTO[];
  readonly editingCategory?: ServiceCategoryResponseDTO;
  readonly isEditMode: boolean;
  readonly submitting = signal(false);
  readonly compressing = signal(false);
  readonly previewFailed = signal(false);
  readonly previewUrl = signal<string>('');
  readonly urlInputValue = signal<string>('');
  readonly errors = signal<string[]>([]);
  readonly form;

  constructor(@Inject(MAT_DIALOG_DATA) data: CategoryDialogData) {
    this.areas = data.areas;
    this.editingCategory = data.category;
    this.isEditMode = Boolean(this.editingCategory);

    const existing = this.editingCategory;
    const matchedAreaId =
      existing?.areaId ??
      this.areas.find((a) => a.name === existing?.responsibleAreaName)?.id ??
      this.areas[0]?.id ??
      0;
    const existingImage = existing?.imageUrl?.trim() ?? '';

    this.previewUrl.set(existingImage);
    this.urlInputValue.set(existingImage.startsWith('data:') ? '' : existingImage);

    this.form = this.fb.nonNullable.group({
      name: [existing?.name ?? '', [Validators.required, notBlankValidator, Validators.maxLength(255)]],
      description: [existing?.description ?? '', [Validators.maxLength(255)]],
      areaId: [matchedAreaId, [Validators.required, Validators.min(1)]],
      price: [existing?.price ?? 0, [Validators.required, Validators.min(0)]],
      active: [existing ? existing.active : true],
      imageUrl: [existingImage],
    });
  }

  onUrlInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.urlInputValue.set(value);
    const trimmed = value.trim();
    this.previewFailed.set(false);
    this.previewUrl.set(trimmed);
    this.form.controls.imageUrl.setValue(trimmed);
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.errors.set(['Selecciona un archivo de imagen válido (JPG, PNG o WebP).']);
      input.value = '';
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      this.errors.set(['La imagen supera el tamaño máximo permitido (10 MB).']);
      input.value = '';
      return;
    }

    this.errors.set([]);
    this.compressing.set(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 800, 0.78);
      this.previewFailed.set(false);
      this.previewUrl.set(dataUrl);
      this.urlInputValue.set('');
      this.form.controls.imageUrl.setValue(dataUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo procesar la imagen.';
      this.errors.set([msg]);
    } finally {
      this.compressing.set(false);
      input.value = '';
    }
  }

  clearPhoto(fileInput: HTMLInputElement): void {
    fileInput.value = '';
    this.urlInputValue.set('');
    this.previewUrl.set('');
    this.previewFailed.set(false);
    this.form.controls.imageUrl.setValue('');
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errors.set([]);

    const { name, description, areaId, price, active, imageUrl } = this.form.getRawValue();
    const numericPrice = Math.round(Number(price) * 100) / 100;
    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      areaId,
      price: Number.isFinite(numericPrice) ? numericPrice : 0,
      active,
      imageUrl: imageUrl.trim() || null,
    };

    const request$ = this.editingCategory
      ? this.adminApi.updateCategory(this.editingCategory.id, payload)
      : this.adminApi.createCategory(payload);

    request$.subscribe({
      next: (saved) => {
        this.submitting.set(false);
        this.dialogRef.close(saved);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errors.set(extractApiErrors(err));
      },
    });
  }
}
