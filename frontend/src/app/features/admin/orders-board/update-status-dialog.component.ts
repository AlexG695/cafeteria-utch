import { Component, Inject, Optional, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { RequestStatus, ServiceRequestResponseDTO } from '../../../core/models/api.models';
import { OrdersApiService } from '../../../core/services/orders-api.service';
import {
  ALLOWED_TRANSITIONS,
  STATUS_LABELS,
  extractApiErrors,
  notBlankValidator,
} from '../../../core/utils/domain.utils';

export interface UpdateStatusDialogData {
  order: ServiceRequestResponseDTO;
  initialStatus?: RequestStatus;
}

@Component({
  selector: 'app-update-status-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="dialog-container">
      <header class="dialog-header">
        <div>
          <span class="eyebrow">Actualizar estado</span>
          <h2 class="folio-code">{{ order.folio }}</h2>
          <p class="subline">{{ order.categoryName }} — Actual: {{ statusLabel(order.status) }}</p>
        </div>
        <button mat-icon-button type="button" aria-label="Cerrar" (click)="dismiss()">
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
          <mat-label>Nuevo estado</mat-label>
          <mat-select formControlName="newStatus" required>
            @for (status of allowedStatuses; track status) {
              <mat-option [value]="status">{{ statusLabel(status) }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <div class="quick-comments">
          <span class="notes-label">Comentarios frecuentes</span>
          <div class="chips-row">
            @for (preset of quickComments; track preset) {
              <button
                type="button"
                class="note-chip"
                (click)="form.controls.comment.setValue(preset)"
              >
                {{ preset }}
              </button>
            }
          </div>
        </div>

        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Comentario de seguimiento</mat-label>
          <textarea
            matInput
            rows="3"
            maxlength="1000"
            formControlName="comment"
            placeholder="Describe el avance o motivo del cambio"
            required
          ></textarea>
          <mat-hint align="end">{{ form.controls.comment.value.length }} / 1000</mat-hint>
          @if (form.controls.comment.touched && form.controls.comment.invalid) {
            <mat-error>El comentario es obligatorio</mat-error>
          }
        </mat-form-field>

        <div class="dialog-actions">
          <button
            mat-stroked-button
            type="button"
            class="btn-utch-outline"
            [disabled]="submitting()"
            (click)="dismiss()"
          >
            Cancelar
          </button>
          <button
            mat-flat-button
            type="submit"
            class="btn-utch-primary submit-btn"
            [disabled]="submitting() || allowedStatuses.length === 0"
          >
            @if (submitting()) {
              <mat-spinner diameter="18"></mat-spinner>
              <span>Guardando...</span>
            } @else {
              <span>Guardar cambio</span>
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
      gap: 16px;
      padding: 20px;
      max-inline-size: 500px;
      width: 100%;
    }

    .dialog-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }

    .eyebrow {
      display: block;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--utch-text-muted);
    }

    .dialog-header h2 {
      font-size: 1.2rem;
      font-weight: 700;
      color: var(--utch-green-text);
    }

    .subline {
      margin: 4px 0 0;
      font-size: 0.85rem;
      color: var(--utch-text-muted);
    }

    .dialog-form {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .full-width {
      width: 100%;
    }

    .quick-comments {
      display: flex;
      flex-direction: column;
      gap: 6px;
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

    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      flex-wrap: wrap;
    }

    .submit-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
  `,
})
export class UpdateStatusDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly ordersApi = inject(OrdersApiService);
  private readonly dialogRef = inject(
    MatDialogRef<UpdateStatusDialogComponent, ServiceRequestResponseDTO>,
    { optional: true }
  );
  private readonly sheetRef = inject(
    MatBottomSheetRef<UpdateStatusDialogComponent, ServiceRequestResponseDTO>,
    { optional: true }
  );

  readonly order: ServiceRequestResponseDTO;
  readonly allowedStatuses: readonly RequestStatus[];
  readonly submitting = signal(false);
  readonly errors = signal<string[]>([]);

  readonly quickComments = [
    'Orden recibida en barra',
    'En preparación',
    'Listo en mostrador para recoger',
    'Entregado en barra',
    'Producto agotado temporalmente',
  ];

  readonly form;

  constructor(
    @Optional() @Inject(MAT_DIALOG_DATA) dialogData: UpdateStatusDialogData | null,
    @Optional() @Inject(MAT_BOTTOM_SHEET_DATA) sheetData: UpdateStatusDialogData | null
  ) {
    const data = dialogData ?? sheetData;
    if (!data) {
      throw new Error('UpdateStatusDialogComponent requiere datos del pedido.');
    }
    this.order = data.order;
    this.allowedStatuses = ALLOWED_TRANSITIONS[this.order.status];
    const defaultStatus =
      data.initialStatus && this.allowedStatuses.includes(data.initialStatus)
        ? data.initialStatus
        : (this.allowedStatuses[0] ?? this.order.status);

    this.form = this.fb.nonNullable.group({
      newStatus: [defaultStatus, [Validators.required]],
      comment: ['', [Validators.required, notBlankValidator, Validators.maxLength(1000)]],
    });
  }

  statusLabel = (status: RequestStatus) => STATUS_LABELS[status];

  dismiss(result?: ServiceRequestResponseDTO): void {
    this.dialogRef?.close(result);
    this.sheetRef?.dismiss(result);
  }

  submit(): void {
    if (this.form.invalid || this.allowedStatuses.length === 0) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errors.set([]);

    const { newStatus, comment } = this.form.getRawValue();
    this.ordersApi
      .updateOrderStatus(this.order.id, {
        newStatus,
        comment: comment.trim(),
      })
      .subscribe({
        next: (updated) => {
          this.submitting.set(false);
          this.dismiss(updated);
        },
        error: (err) => {
          this.submitting.set(false);
          this.errors.set(extractApiErrors(err));
        },
      });
  }
}
