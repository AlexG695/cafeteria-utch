import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models/api.models';
import { AuthService } from '../services/auth.service';

export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return router.createUrlTree([authService.getHomeRoute(authService.role())]);
  }
  return true;
};

export function roleGuard(allowedRoles: readonly UserRole[]): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.isAuthenticated()) {
      return router.createUrlTree(['/iniciar-sesion']);
    }

    const currentRole = authService.role();
    if (currentRole && allowedRoles.includes(currentRole)) {
      return true;
    }

    return router.createUrlTree([authService.getHomeRoute(currentRole)]);
  };
}

/**
 * Punto de entrada para "/" y rutas desconocidas:
 * con sesión envía al inicio del rol, sin sesión envía a iniciar sesión.
 */
export const entryRedirectGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return router.createUrlTree([authService.getHomeRoute(authService.role())]);
  }
  return router.createUrlTree(['/iniciar-sesion']);
};
