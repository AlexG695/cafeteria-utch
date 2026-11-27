import { Routes } from '@angular/router';
import { entryRedirectGuard, guestGuard, roleGuard } from './core/guards/auth.guard';
import { AppShellComponent } from './core/layout/app-shell.component';

export const routes: Routes = [
  {
    path: 'iniciar-sesion',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'login',
    redirectTo: '/iniciar-sesion',
    pathMatch: 'full',
  },
  {
    path: '',
    pathMatch: 'full',
    canActivate: [entryRedirectGuard],
    children: [],
  },
  {
    path: '',
    component: AppShellComponent,
    children: [
      {
        path: 'estudiante/menu',
        canActivate: [roleGuard(['ROLE_STUDENT'])],
        loadComponent: () =>
          import('./features/student/menu/student-menu.component').then(
            (m) => m.StudentMenuComponent
          ),
      },
      {
        path: 'estudiante/carrito',
        canActivate: [roleGuard(['ROLE_STUDENT'])],
        loadComponent: () =>
          import('./features/student/cart/student-cart.component').then(
            (m) => m.StudentCartComponent
          ),
      },
      {
        path: 'estudiante/pedidos',
        canActivate: [roleGuard(['ROLE_STUDENT'])],
        loadComponent: () =>
          import('./features/student/orders/student-orders.component').then(
            (m) => m.StudentOrdersComponent
          ),
      },
      {
        path: 'personal/pedidos',
        canActivate: [roleGuard(['ROLE_AREA_MANAGER'])],
        loadComponent: () =>
          import('./features/admin/orders-board/orders-board.component').then(
            (m) => m.OrdersBoardComponent
          ),
      },
      {
        path: 'admin/pedidos',
        canActivate: [roleGuard(['ROLE_ADMIN'])],
        loadComponent: () =>
          import('./features/admin/orders-board/orders-board.component').then(
            (m) => m.OrdersBoardComponent
          ),
      },
      {
        path: 'admin/catalogo',
        canActivate: [roleGuard(['ROLE_ADMIN'])],
        loadComponent: () =>
          import('./features/admin/catalog/admin-catalog.component').then(
            (m) => m.AdminCatalogComponent
          ),
      },
      // Compatibilidad con rutas previas
      { path: 'student/menu', redirectTo: 'estudiante/menu', pathMatch: 'full' },
      { path: 'student/orders', redirectTo: 'estudiante/pedidos', pathMatch: 'full' },
      { path: 'staff/orders', redirectTo: 'personal/pedidos', pathMatch: 'full' },
      { path: 'admin/orders', redirectTo: 'admin/pedidos', pathMatch: 'full' },
      { path: 'admin/catalog', redirectTo: 'admin/catalogo', pathMatch: 'full' },
    ],
  },
  {
    path: '**',
    canActivate: [entryRedirectGuard],
    children: [],
  },
];
