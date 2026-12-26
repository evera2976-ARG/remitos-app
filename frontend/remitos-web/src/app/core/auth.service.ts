import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { API_BASE } from './api.service';

export interface UsuarioSesion {
  id: number;
  email: string;
  nombre: string;
  rol: 'ADMIN' | 'LECTURA';
}

interface RespuestaLogin {
  token: string;
  usuario: UsuarioSesion;
}

const CLAVE = 'remitos.sesion';

const ETIQUETAS_ROL: Record<string, string> = {
  ADMIN: 'Administrador',
  LECTURA: 'Solo lectura',
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly sesion = signal<RespuestaLogin | null>(this.leer());

  readonly usuario = computed(() => this.sesion()?.usuario ?? null);
  readonly esAdmin = computed(() => this.sesion()?.usuario.rol === 'ADMIN');
  readonly etiquetaRol = computed(
    () => ETIQUETAS_ROL[this.sesion()?.usuario.rol ?? ''] ?? 'Solo lectura',
  );
  readonly logueado = computed(() => this.sesion() !== null);

  get token(): string | null {
    return this.sesion()?.token ?? null;
  }

  login(email: string, password: string): Observable<RespuestaLogin> {
    return this.http.post<RespuestaLogin>(`${API_BASE}/auth/login`, { email, password }).pipe(
      tap((r) => {
        this.sesion.set(r);
        try {
          sessionStorage.setItem(CLAVE, JSON.stringify(r));
        } catch {
          /* sin almacenamiento: la sesión dura hasta recargar */
        }
      }),
    );
  }

  logout(irALogin = true) {
    this.sesion.set(null);
    try {
      sessionStorage.removeItem(CLAVE);
    } catch {
      /* nada */
    }
    if (irALogin) this.router.navigate(['/login']);
  }

  private leer(): RespuestaLogin | null {
    try {
      const crudo = sessionStorage.getItem(CLAVE);
      return crudo ? (JSON.parse(crudo) as RespuestaLogin) : null;
    } catch {
      return null;
    }
  }
}
