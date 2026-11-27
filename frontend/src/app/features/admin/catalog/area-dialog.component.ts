import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AreaResponseDTO } from '../../../core/models/api.models';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { extractApiErrors, notBlankValidator } from '../../../core/utils/domain.utils';

@Component({
  selector: 'app-area-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="dialog-container">
      <header class="dialog-header">
        <h2>Nueva barra</h2>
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
          <mat-label>Nombre de la barra</mat-label>
          <input
            matInput
            type="text"
            maxlength="255"
            formControlName="name"
            placeholder="Ej. Barra Cafetería Central"
            required
          />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <mat-error>El nombre de la barra es obligatorio</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Descripción</mat-label>
          <textarea
            matInput
            rows="3"
            maxlength="255"
            formControlName="description"
            placeholder="Bebidas calientes, snacks y recolección rápida"
          ></textarea>
        </mat-form-field>

        <div class="dialog-actions">
          <button
            mat-stroked-button
            type="button"
            class="btn-utch-outline"
            [disabled]="submitting()"
            (click)="dialogRef.close()"
          >
            Cancelar
          </button>
          <button
            mat-flat-button
            type="submit"
            class="btn-utch-primary submit-btn"
            [disabled]="submitting()"
          >
            @if (submitting()) {
              <mat-spinner diameter="18"></mat-spinner>
              <span>Guardando...</span>
            } @else {
              <span>Crear barra</span>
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
      max-inline-size: 460px;
      width: 100%;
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

    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }

    .submit-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
  `,
})
export class AreaDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly adminApi = inject(AdminApiService);
  readonly dialogRef = inject(MatDialogRef<AreaDialogComponent, AreaResponseDTO>);

  readonly submitting = signal(false);
  readonly errors = signal<string[]>([]);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, notBlankValidator, Validators.maxLength(255)]],
    description: ['', [Validators.maxLength(255)]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errors.set([]);

    const { name, description } = this.form.getRawValue();
    this.adminApi
      .createArea({
        name: name.trim(),
        description: description.trim() || undefined,
      })
      .subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.dialogRef.close(created);
        },
        error: (err) => {
          this.submitting.set(false);
          this.errors.set(extractApiErrors(err));
        },
      });
  }
}
