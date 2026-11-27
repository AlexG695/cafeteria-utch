import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../../core/services/auth.service';
import { extractApiErrors, notBlankValidator } from '../../../core/utils/domain.utils';

@Component({
  selector: 'app-login',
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
    <main class="login-page">
      <section class="login-card utch-card">
        <header class="login-header">
          <div class="brand-badge">
            <span class="brand-monogram" aria-hidden="true">UTCH</span>
          </div>
          <h1>Cafetería UTCH</h1>
          <p class="login-subtitle">Acceso al sistema de pedidos y recolección en barra</p>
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

        <form [formGroup]="form" (ngSubmit)="submit()" class="login-form" novalidate>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Correo institucional</mat-label>
            <input
              matInput
              type="email"
              id="email"
              name="email"
              formControlName="email"
              autocomplete="username"
              spellcheck="false"
              enterkeyhint="next"
              placeholder="usuario@utch.edu.mx"
              required
            />
            <mat-icon matPrefix aria-hidden="true">mail_outline</mat-icon>
            @if (form.controls.email.touched && form.controls.email.hasError('required')) {
              <mat-error>Ingresa tu correo institucional</mat-error>
            } @else if (form.controls.email.touched && form.controls.email.hasError('email')) {
              <mat-error>El formato de correo no es válido</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Contraseña</mat-label>
            <input
              matInput
              [type]="hidePassword() ? 'password' : 'text'"
              id="password"
              name="password"
              formControlName="password"
              autocomplete="current-password"
              enterkeyhint="done"
              required
            />
            <mat-icon matPrefix aria-hidden="true">lock_outline</mat-icon>
            <button
              mat-icon-button
              matSuffix
              type="button"
              [attr.aria-label]="hidePassword() ? 'Mostrar contraseña' : 'Ocultar contraseña'"
              (click)="togglePassword()"
            >
              <mat-icon>{{ hidePassword() ? 'visibility' : 'visibility_off' }}</mat-icon>
            </button>
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <mat-error>Ingresa tu contraseña</mat-error>
            }
          </mat-form-field>

          <button
            mat-flat-button
            type="submit"
            class="btn-utch-primary submit-btn"
            [disabled]="submitting()"
          >
            @if (submitting()) {
              <mat-spinner diameter="18"></mat-spinner>
              <span>Verificando...</span>
            } @else {
              <span>Iniciar sesión</span>
            }
          </button>
        </form>

        <footer class="demo-panel">
          <div class="demo-title">Cuentas de prueba</div>
          <div class="demo-actions">
            <button
              mat-stroked-button
              type="button"
              class="btn-utch-outline demo-btn"
              (click)="fillDemo('alex.garcia@utch.edu.mx')"
            >
              Estudiante
            </button>
            <button
              mat-stroked-button
              type="button"
              class="btn-utch-outline demo-btn"
              (click)="fillDemo('dania.marquez@utch.edu.mx')"
            >
              Personal de barra
            </button>
            <button
              mat-stroked-button
              type="button"
              class="btn-utch-outline demo-btn"
              (click)="fillDemo('alan.ramos@utch.edu.mx')"
            >
              Administrador
            </button>
          </div>
        </footer>
      </section>
    </main>
  `,
  styles: `
    .login-page {
      min-block-size: 100dvh;
      display: grid;
      place-items: center;
      padding: 20px 16px;
      background-color: var(--utch-bg);
    }

    .login-card {
      width: 100%;
      max-inline-size: 420px;
      padding: 28px 24px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .login-header {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .brand-badge {
      display: flex;
      align-items: center;
    }

    .brand-monogram {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 5px 10px;
      border-radius: 6px;
      background-color: var(--utch-green);
      color: #ffffff;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.08em;
    }

    .login-header h1 {
      font-size: 1.45rem;
      font-weight: 700;
      letter-spacing: -0.01em;
    }

    .login-subtitle {
      margin: 0;
      font-size: 0.9rem;
      color: var(--utch-text-muted);
    }

    .login-form {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .full-width {
      width: 100%;
    }

    .submit-btn {
      width: 100%;
      min-block-size: 46px;
      margin-top: 4px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }

    .demo-panel {
      padding-top: 16px;
      border-top: 1px solid var(--utch-border);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .demo-title {
      font-size: 0.78rem;
      color: var(--utch-text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .demo-actions {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }

    .demo-btn {
      font-size: 0.8rem;
      padding: 0 8px;
    }
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly hidePassword = signal(true);
  readonly submitting = signal(false);
  readonly errors = signal<string[]>([]);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, notBlankValidator]],
  });

  togglePassword(): void {
    this.hidePassword.update((v) => !v);
  }

  fillDemo(email: string): void {
    this.form.patchValue({
      email,
      password: 'Sigsu2026*',
    });
    this.errors.set([]);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errors.set([]);

    const { email, password } = this.form.getRawValue();
    this.authService.login({ email: email.trim(), password }).subscribe({
      next: (res) => {
        this.submitting.set(false);
        void this.router.navigate([this.authService.getHomeRoute(res.role)]);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errors.set(extractApiErrors(err));
      },
    });
  }
}
