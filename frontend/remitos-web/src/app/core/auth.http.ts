import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/** Agrega el token a cada pedido y, si la API responde 401, cierra la sesión. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token;
  const conToken = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(conToken).pipe(
    catchError((e) => {
      if (e.status === 401 && !req.url.endsWith('/auth/login')) auth.logout();
      return throwError(() => e);
    }),
  );
};

/** Solo entra quien inició sesión. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.logueado() ? true : inject(Router).createUrlTree(['/login']);
};

/** Solo entra un ADMIN. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (!auth.logueado()) return inject(Router).createUrlTree(['/login']);
  return auth.esAdmin() ? true : inject(Router).createUrlTree(['/']);
};
