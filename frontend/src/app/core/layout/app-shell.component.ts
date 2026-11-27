import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatBadgeModule } from '@angular/material/badge';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { AuthService } from '../services/auth.service';
import { CartService } from '../services/cart.service';
import { OrderNotificationService } from '../services/order-notification.service';
import { ViewportService } from '../services/viewport.service';
import { ROLE_LABELS, formatRelativeTime } from '../utils/domain.utils';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  isCart?: boolean;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatButtonModule,
    MatIconModule,
    MatBadgeModule,
    MatMenuModule,
  ],
  template: `
    <mat-menu #notifMenu="matMenu" xPosition="before" class="notif-menu-panel">
      <div class="notif-panel" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()" tabindex="-1">
        <div class="notif-header">
          <strong>Notificaciones</strong>
          <button
            mat-button
            type="button"
            class="notif-mark-btn"
            [disabled]="unreadCount() === 0"
            (click)="markAllAsRead()"
          >
            Marcar como leídas
          </button>
        </div>

        @if (browserPermission() === 'default') {
          <div class="notif-permission">
            <span>Recibe avisos aunque la pestaña esté en segundo plano.</span>
            <button mat-stroked-button type="button" class="btn-utch-outline" (click)="enableBrowserNotifications()">
              Activar avisos del navegador
            </button>
          </div>
        }

        @if (notifications().length === 0) {
          <div class="notif-empty">Sin notificaciones nuevas</div>
        } @else {
          <ul class="notif-list">
            @for (item of notifications(); track item.id) {
              <li class="notif-item" [class.notif-unread]="!item.read">
                <div class="notif-item-title">{{ item.title }}</div>
                <div class="notif-item-message">{{ item.message }}</div>
                <div class="notif-item-time">{{ relativeTime(item.timestamp) }}</div>
              </li>
            }
          </ul>
        }
      </div>
    </mat-menu>

    @if (viewport.isMobile()) {
      <div class="mobile-layout">
        <header class="mobile-topbar">
          <div class="brand-inline">
            <span class="brand-mark" aria-hidden="true">UTCH</span>
            <div class="brand-copy">
              <span class="brand-title">Cafetería UTCH</span>
              <span class="brand-role">{{ roleLabel() }}</span>
            </div>
          </div>

          <div class="topbar-actions">
            <button
              mat-icon-button
              type="button"
              class="topbar-icon-btn"
              aria-label="Ver notificaciones"
              [matMenuTriggerFor]="notifMenu"
            >
              <mat-icon
                [matBadge]="unreadCount()"
                [matBadgeHidden]="unreadCount() === 0"
                matBadgeSize="small"
                aria-hidden="true"
              >
                notifications
              </mat-icon>
            </button>

            @if (isStudent()) {
              <a
                mat-icon-button
                routerLink="/estudiante/carrito"
                aria-label="Ver carrito"
                class="topbar-icon-btn"
              >
                <mat-icon
                  [matBadge]="cartCount()"
                  [matBadgeHidden]="cartCount() === 0"
                  matBadgeSize="small"
                  aria-hidden="true"
                >
                  shopping_cart
                </mat-icon>
              </a>
            }

            <button
              mat-icon-button
              type="button"
              class="topbar-icon-btn"
              aria-label="Cerrar sesión"
              (click)="logout()"
            >
              <mat-icon>logout</mat-icon>
            </button>
          </div>
        </header>

        <main class="mobile-content">
          <router-outlet />
        </main>

        <nav class="mobile-bottom-nav" aria-label="Navegación principal">
          @for (item of navItems(); track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="nav-active"
              class="bottom-nav-link"
            >
              @if (item.isCart) {
                <mat-icon
                  [matBadge]="cartCount()"
                  [matBadgeHidden]="cartCount() === 0"
                  matBadgeSize="small"
                  aria-hidden="true"
                >
                  {{ item.icon }}
                </mat-icon>
              } @else {
                <mat-icon aria-hidden="true">{{ item.icon }}</mat-icon>
              }
              <span>{{ item.label }}</span>
            </a>
          }
        </nav>
      </div>
    } @else {
      <mat-sidenav-container class="desktop-shell">
        <mat-sidenav mode="side" opened class="desktop-sidenav">
          <div class="sidenav-inner">
            <div class="sidenav-brand">
              <span class="brand-mark" aria-hidden="true">UTCH</span>
              <div>
                <div class="brand-title">Cafetería UTCH</div>
                <div class="brand-role">{{ roleLabel() }}</div>
              </div>
            </div>

            <nav class="sidenav-links" aria-label="Navegación principal">
              @for (item of navItems(); track item.route) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="sidenav-active"
                  class="sidenav-link"
                >
                  <mat-icon aria-hidden="true">{{ item.icon }}</mat-icon>
                  <span class="sidenav-link-label">{{ item.label }}</span>
                  @if (item.isCart && cartCount() > 0) {
                    <span class="sidenav-count">{{ cartCount() }}</span>
                  }
                </a>
              }
            </nav>

            <div class="sidenav-footer">
              @if (user(); as current) {
                <div class="user-card">
                  <div class="user-name">{{ current.fullName }}</div>
                  <div class="user-email">{{ current.email }}</div>
                </div>
              }
              <button
                mat-stroked-button
                type="button"
                class="btn-utch-outline logout-btn"
                (click)="logout()"
              >
                <mat-icon aria-hidden="true">logout</mat-icon>
                Cerrar sesión
              </button>
            </div>
          </div>
        </mat-sidenav>

        <mat-sidenav-content class="desktop-content">
          <header class="desktop-topbar">
            <span class="desktop-topbar-note">Recolección en barra · Comunidad UTCH</span>
            <div class="desktop-topbar-actions">
              <button
                mat-icon-button
                type="button"
                class="topbar-icon-btn"
                aria-label="Ver notificaciones"
                [matMenuTriggerFor]="notifMenu"
              >
                <mat-icon
                  [matBadge]="unreadCount()"
                  [matBadgeHidden]="unreadCount() === 0"
                  matBadgeSize="small"
                  aria-hidden="true"
                >
                  notifications
                </mat-icon>
              </button>

              @if (isStudent()) {
                <a
                  mat-stroked-button
                  routerLink="/estudiante/carrito"
                  class="btn-utch-outline cart-topbar-btn"
                >
                  <mat-icon
                    [matBadge]="cartCount()"
                    [matBadgeHidden]="cartCount() === 0"
                    matBadgeSize="small"
                    aria-hidden="true"
                  >
                    shopping_cart
                  </mat-icon>
                  <span>Carrito</span>
                </a>
              }
            </div>
          </header>

          <div class="content-container">
            <router-outlet />
          </div>
        </mat-sidenav-content>
      </mat-sidenav-container>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .brand-mark {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 4px 8px;
      border-radius: 6px;
      background-color: var(--utch-green);
      color: #ffffff;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.08em;
    }

    .brand-title {
      font-size: 0.98rem;
      font-weight: 700;
      color: var(--utch-text);
      line-height: 1.2;
    }

    .brand-role {
      font-size: 0.75rem;
      color: var(--utch-text-muted);
      line-height: 1.2;
    }

    /* Desktop Shell */
    .desktop-shell {
      block-size: 100dvh;
      max-block-size: 100dvh;
      overflow: hidden;
      background-color: var(--utch-bg);
    }

    .desktop-sidenav {
      --mat-sidenav-container-width: 256px;
      --mat-sidenav-container-shape: 0px;
      inline-size: 256px;
      min-inline-size: 256px;
      max-inline-size: 256px;
      block-size: 100%;
      background-color: var(--utch-surface);
      border-right: 1px solid var(--utch-border);
      border-radius: 0;
    }

    .sidenav-inner {
      display: flex;
      flex-direction: column;
      block-size: 100%;
      min-block-size: 0;
      overflow: hidden;
      padding: 20px 14px;
      gap: 24px;
    }

    .sidenav-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
      padding: 4px 8px 16px;
      border-bottom: 1px solid var(--utch-border);
    }

    .sidenav-links {
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1 1 auto;
      min-block-size: 0;
      overflow-y: auto;
    }

    .sidenav-link {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-shrink: 0;
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid transparent;
      text-decoration: none;
      color: var(--utch-text-muted);
      font-size: 0.92rem;
      font-weight: 500;
      min-block-size: 44px;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
    }

    .sidenav-link:hover {
      background-color: var(--utch-surface-elevated);
      color: var(--utch-text);
    }

    .sidenav-link.sidenav-active {
      background-color: var(--utch-green-subtle);
      border-color: var(--utch-green);
      color: var(--utch-green-text);
      font-weight: 600;
    }

    .sidenav-link-label {
      flex: 1;
    }

    .sidenav-count {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-inline-size: 22px;
      height: 22px;
      padding: 0 6px;
      border-radius: 999px;
      background-color: var(--utch-green);
      color: #ffffff;
      font-size: 0.74rem;
      font-weight: 700;
    }

    .sidenav-footer {
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      gap: 12px;
      padding-top: 14px;
      border-top: 1px solid var(--utch-border);
    }

    .user-card {
      padding: 8px 10px;
      background-color: var(--utch-bg);
      border: 1px solid var(--utch-border);
      border-radius: 8px;
    }

    .user-name {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--utch-text);
    }

    .user-email {
      font-size: 0.76rem;
      color: var(--utch-text-muted);
      overflow-wrap: anywhere;
    }

    .logout-btn {
      width: 100%;
    }

    .desktop-content {
      block-size: 100%;
      overflow-y: auto;
      background-color: var(--utch-bg);
    }

    .desktop-topbar {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 28px;
      background-color: var(--utch-surface);
      border-bottom: 1px solid var(--utch-border);
    }

    .desktop-topbar-note {
      font-size: 0.84rem;
      color: var(--utch-text-muted);
    }

    .desktop-topbar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .cart-topbar-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .content-container {
      max-inline-size: 1200px;
      margin: 0 auto;
      padding: 28px 28px 40px;
    }

    /* Mobile-First Layout */
    .mobile-layout {
      display: flex;
      flex-direction: column;
      min-block-size: 100dvh;
      background-color: var(--utch-bg);
    }

    .mobile-topbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: max(10px, env(safe-area-inset-top, 0px)) 16px 10px;
      background-color: var(--utch-surface);
      border-bottom: 1px solid var(--utch-border);
    }

    .brand-inline {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .brand-copy {
      display: flex;
      flex-direction: column;
    }

    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .topbar-icon-btn {
      color: var(--utch-text-muted);
    }

    .mobile-content {
      flex: 1;
      padding: 16px 16px calc(76px + env(safe-area-inset-bottom, 0px));
    }

    .mobile-bottom-nav {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 30;
      display: flex;
      align-items: stretch;
      justify-content: space-around;
      background-color: var(--utch-surface);
      border-top: 1px solid var(--utch-border);
      padding-bottom: env(safe-area-inset-bottom, 0px);
    }

    .bottom-nav-link {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      min-block-size: 56px;
      padding: 6px 8px;
      text-decoration: none;
      color: var(--utch-text-muted);
      font-size: 0.74rem;
      font-weight: 500;
      border-top: 2px solid transparent;
    }

    .bottom-nav-link mat-icon {
      font-size: 21px;
      width: 21px;
      height: 21px;
    }

    .bottom-nav-link.nav-active {
      color: var(--utch-green-text);
      border-top-color: var(--utch-green-hover);
      font-weight: 600;
    }
  `,
})
export class AppShellComponent {
  private readonly authService = inject(AuthService);
  private readonly cartService = inject(CartService);
  private readonly notificationService = inject(OrderNotificationService);
  readonly viewport = inject(ViewportService);

  readonly user = this.authService.currentUser;
  readonly cartCount = this.cartService.totalItems;
  readonly notifications = this.notificationService.notifications;
  readonly unreadCount = this.notificationService.unreadCount;
  readonly browserPermission = this.notificationService.browserPermission;
  readonly relativeTime = (timestamp: number) => formatRelativeTime(timestamp);

  markAllAsRead(): void {
    this.notificationService.markAllAsRead();
  }

  enableBrowserNotifications(): void {
    void this.notificationService.requestBrowserPermission();
  }
  readonly isStudent = computed(() => this.authService.role() === 'ROLE_STUDENT');

  readonly roleLabel = computed(() => {
    const role = this.authService.role();
    return role ? ROLE_LABELS[role] : '';
  });

  readonly navItems = computed<NavItem[]>(() => {
    switch (this.authService.role()) {
      case 'ROLE_STUDENT':
        return [
          { label: 'Menú', route: '/estudiante/menu', icon: 'restaurant_menu' },
          {
            label: 'Carrito',
            route: '/estudiante/carrito',
            icon: 'shopping_cart',
            isCart: true,
          },
          { label: 'Mis pedidos', route: '/estudiante/pedidos', icon: 'receipt_long' },
        ];
      case 'ROLE_AREA_MANAGER':
        return [{ label: 'Pedidos', route: '/personal/pedidos', icon: 'storefront' }];
      case 'ROLE_ADMIN':
        return [
          { label: 'Pedidos', route: '/admin/pedidos', icon: 'assignment' },
          { label: 'Productos y barras', route: '/admin/catalogo', icon: 'inventory_2' },
        ];
      default:
        return [];
    }
  });

  logout(): void {
    this.authService.logout(true);
  }
}
