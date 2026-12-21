import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RemitosConfig } from '../config/remitos-config';

export const NOTIFICACION_PROVIDER = Symbol('NOTIFICACION_PROVIDER');

export type CanalNotificacion = 'WHATSAPP' | 'EMAIL';

export interface MensajeNotificacion {
  canal: CanalNotificacion;
  destinatario: string;
  asunto: string;
  cuerpo: string;
  adjuntoUrl?: string;
}

export interface ResultadoNotificacion {
  enviado: true;
  canal: CanalNotificacion;
  destinatario: string;
  origen: 'SIMULADO' | 'WEBHOOK';
  referencia: string;
}

export interface NotificacionProvider {
  enviar(msg: MensajeNotificacion): Promise<ResultadoNotificacion>;
}

/** Adaptador simulado para desarrollo/demo (`NOTIFICACION_MODO=simulado`). */
@Injectable()
export class SimuladoNotificacionAdapter implements NotificacionProvider {
  async enviar(msg: MensajeNotificacion): Promise<ResultadoNotificacion> {
    return {
      enviado: true,
      canal: msg.canal,
      destinatario: msg.destinatario,
      origen: 'SIMULADO',
      referencia: `${msg.canal}-SIM-${Date.now()}`,
    };
  }
}

/**
 * Adaptador real vía Webhook (`NOTIFICACION_MODO=webhook`), compatible con
 * WhatsApp Cloud API / Twilio / n8n o servicio SMTP/Resend propio.
 */
@Injectable()
export class WebhookNotificacionAdapter implements NotificacionProvider {
  constructor(private readonly config: RemitosConfig) {}

  async enviar(msg: MensajeNotificacion): Promise<ResultadoNotificacion> {
    const url =
      msg.canal === 'WHATSAPP'
        ? this.config.notificacion.whatsappWebhookUrl
        : this.config.notificacion.emailWebhookUrl;

    if (!url) {
      throw new ServiceUnavailableException(
        `Falta configurar el webhook para ${msg.canal} en NOTIFICACION_MODO=webhook.`,
      );
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msg),
      });
      if (!res.ok) {
        throw new BadGatewayException(
          `Webhook ${msg.canal} respondió HTTP ${res.status}.`,
        );
      }
      return {
        enviado: true,
        canal: msg.canal,
        destinatario: msg.destinatario,
        origen: 'WEBHOOK',
        referencia: `${msg.canal}-WH-${Date.now()}`,
      };
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      throw new ServiceUnavailableException(
        `No se pudo enviar notificación ${msg.canal}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
