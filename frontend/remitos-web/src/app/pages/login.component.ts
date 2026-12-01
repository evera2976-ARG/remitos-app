import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { mensajeDeError } from '../core/api.service';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h1 class="titulo">GESTIÓN DE REMITOS</h1>
    <form class="login" (ngSubmit)="entrar()">
      <label>Email <input type="email" name="email" [(ngModel)]="email" autocomplete="username" required /></label>
      <label>Contraseña <input type="password" name="password" [(ngModel)]="password" autocomplete="current-password" required /></label>
      <button class="btn" type="submit" [disabled]="cargando() || !email || !password">Ingresar</button>
      @if (error()) { <p class="error">{{ error() }}</p> }
      <p class="aviso">Demo: admin&#64;demo.com (puede editar) o lectura&#64;demo.com (solo consulta). Clave: Demo1234!</p>
    </form>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  email = '';
  password = '';
  cargando = signal(false);
  error = signal('');

  entrar() {
    this.cargando.set(true);
    this.error.set('');
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/']),
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.cargando.set(false);
      },
    });
  }
}
