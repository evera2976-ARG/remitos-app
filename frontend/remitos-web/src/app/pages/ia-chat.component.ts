import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, finalize, of } from 'rxjs';
import { ApiService, mensajeDeError } from '../core/api.service';
import { MuestraChatIa } from '../core/models';

export interface MensajeChat {
  autor: 'usuario' | 'ia';
  texto: string;
  origen?: string;
  total?: number;
  muestra?: MuestraChatIa[];
}

/**
 * Pantalla conversacional dedicada ("Consultar con IA").
 * Permite hacer preguntas en lenguaje natural sobre los remitos y recibir
 * respuestas basadas en datos reales junto con una vista previa de coincidencias.
 */
@Component({
  selector: 'app-ia-chat',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './ia-chat.component.html',
  styleUrls: ['./ia-chat.component.css'],
})
export class IaChatComponent {
  private readonly api = inject(ApiService);

  pregunta = '';
  enviando = signal(false);
  error = signal('');
  mensajes = signal<MensajeChat[]>([
    {
      autor: 'ia',
      texto:
        'Hola, soy tu asistente de remitos. Podés preguntarme por remitos presentados, sin presentar, con inconvenientes, demorados más de 7 días hábiles, estado ANMAT o envíos de OCA/Andreani.',
    },
  ]);

  readonly sugerencias = [
    '¿Qué remitos tengo presentados?',
    'Mostrame los remitos sin presentar',
    '¿Cuáles tienen inconvenientes?',
    '¿Qué remitos están demorados más de 7 días hábiles?',
    '¿Qué órdenes de OCA o Andreani tengo?',
  ];

  enviar(texto?: string) {
    const q = (texto ?? this.pregunta).trim();
    if (!q || this.enviando()) return;

    this.pregunta = '';
    this.error.set('');
    this.mensajes.update((m) => [...m, { autor: 'usuario', texto: q }]);
    this.enviando.set(true);

    this.api
      .chatIa(q)
      .pipe(
        catchError((e) => {
          this.error.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.enviando.set(false)),
      )
      .subscribe((res) => {
        if (!res) return;
        this.mensajes.update((m) => [
          ...m,
          {
            autor: 'ia',
            texto: res.respuesta.replace(/\*\*/g, ''),
            origen: res.origen,
            total: res.totalCoincidencias,
            muestra: res.muestra,
          },
        ]);
      });
  }
}
