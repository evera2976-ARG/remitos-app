import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { mensajeDeError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly lineasDemo = environment.lineasDemo;
  email = '';
  password = '';
  cargando = signal(false);
  error = signal('');

  entrar(emailDom = '', passDom = '') {
    const email = (this.email || emailDom).trim();
    const password = this.password || passDom;
    if (!email || !password) {
      this.error.set('Completá tu email y contraseña.');
      return;
    }

    this.cargando.set(true);
    this.error.set('');
    this.auth.login(email, password).subscribe({
      next: () => this.router.navigate(['/']),
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.cargando.set(false);
      },
    });
  }
}
