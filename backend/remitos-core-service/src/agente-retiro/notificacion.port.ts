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
  origen: 'SIMULADO' | 'WHATSAPP_CLOUD' | 'TWILIO' | 'RESEND' | 'WEBHOOK';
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
 * Adaptador real profesional (`NOTIFICACION_MODO=real` o `webhook`):
 * - Para **WHATSAPP**: usa la API oficial de Meta WhatsApp Cloud (`WHATSAPP_PHONE_NUMBER_ID`
 *   + `WHATSAPP_ACCESS_TOKEN`) o, en su defecto, `NOTIFICACION_WHATSAPP_WEBHOOK_URL`.
 * - Para **EMAIL**: usa la API oficial de Resend (`RESEND_API_KEY`) o, en su defecto,
 *   `NOTIFICACION_EMAIL_WEBHOOK_URL`.
 */
@Injectable()
export class WebhookNotificacionAdapter implements NotificacionProvider {
  private twilioContentSidCache: string | null = null;

  constructor(private readonly config: RemitosConfig) {}

  async enviar(msg: MensajeNotificacion): Promise<ResultadoNotificacion> {
    if (msg.canal === 'WHATSAPP') {
      const {
        twilioAccountSid,
        twilioAuthToken,
        twilioWhatsappFrom,
        whatsappPhoneNumberId,
        whatsappAccessToken,
        whatsappWebhookUrl,
      } = this.config.notificacion;

      if (twilioAccountSid && twilioAuthToken) {
        return this.enviarTwilioWhatsApp(
          msg,
          twilioAccountSid,
          twilioAuthToken,
          twilioWhatsappFrom,
        );
      }
      if (whatsappPhoneNumberId && whatsappAccessToken) {
        return this.enviarWhatsAppCloud(msg, whatsappPhoneNumberId, whatsappAccessToken);
      }
      if (whatsappWebhookUrl) {
        return this.enviarWebhook(msg, whatsappWebhookUrl);
      }
      throw new ServiceUnavailableException(
        'Faltan credenciales de WhatsApp: configurá TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN, o WHATSAPP_PHONE_NUMBER_ID + WHATSAPP_ACCESS_TOKEN, o NOTIFICACION_WHATSAPP_WEBHOOK_URL.',
      );
    }

    const { resendApiKey, emailFrom, emailWebhookUrl } = this.config.notificacion;
    if (resendApiKey) {
      return this.enviarResendEmail(msg, resendApiKey, emailFrom);
    }
    if (emailWebhookUrl) {
      return this.enviarWebhook(msg, emailWebhookUrl);
    }
    throw new ServiceUnavailableException(
      'Faltan credenciales de Email: configurá RESEND_API_KEY o NOTIFICACION_EMAIL_WEBHOOK_URL.',
    );
  }

  private async enviarTwilioWhatsApp(
    msg: MensajeNotificacion,
    accountSid: string,
    authToken: string,
    from: string,
  ): Promise<ResultadoNotificacion> {
    const digitos = msg.destinatario.replace(/\D/g, '');
    const to = `whatsapp:+${digitos}`;
    const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;
    const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
    const contentSid =
      this.config.notificacion.twilioContentSid || this.twilioContentSidCache;

    const enviarForm = (sid?: string | null) => {
      const form = new URLSearchParams({
        From: from.startsWith('whatsapp:') ? from : `whatsapp:${from}`,
        To: to,
      });
      if (sid) {
        form.set('ContentSid', sid);
        form.set(
          'ContentVariables',
          JSON.stringify({ '1': msg.asunto, '2': msg.cuerpo }),
        );
      } else {
        form.set('Body', msg.cuerpo);
      }
      return fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
    };

    try {
      let res = await enviarForm(contentSid);
      if (!res.ok) {
        const detalle = await res.text().catch(() => '');
        // Si Twilio Trial exige ContentSid (21654), consultamos Content API para obtener la plantilla disponible.
        if (res.status === 400 && detalle.includes('21654') && !contentSid) {
          const descubierto = await this.descubrirTwilioContentSid(auth);
          if (descubierto) {
            this.twilioContentSidCache = descubierto;
            res = await enviarForm(descubierto);
          } else {
            throw new BadGatewayException(`Twilio WhatsApp respondió HTTP ${res.status}: ${detalle.slice(0, 180)}.`);
          }
        } else {
          throw new BadGatewayException(
            `Twilio WhatsApp respondió HTTP ${res.status}${detalle ? `: ${detalle.slice(0, 180)}` : ''}.`,
          );
        }
      }
      if (!res.ok) {
        const detalle = await res.text().catch(() => '');
        throw new BadGatewayException(
          `Twilio WhatsApp respondió HTTP ${res.status}${detalle ? `: ${detalle.slice(0, 180)}` : ''}.`,
        );
      }
      const data = (await res.json()) as { sid?: string };
      return {
        enviado: true,
        canal: 'WHATSAPP',
        destinatario: msg.destinatario,
        origen: 'TWILIO',
        referencia: data.sid ?? `TW-${Date.now()}`,
      };
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      throw new ServiceUnavailableException(
        `No se pudo enviar mediante Twilio WhatsApp: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async descubrirTwilioContentSid(basicAuth: string): Promise<string | null> {
    const res = await fetch('https://content.twilio.com/v1/Content?PageSize=10', {
      headers: { Authorization: `Basic ${basicAuth}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { contents?: Array<{ sid?: string }> };
    return data.contents?.[0]?.sid ?? null;
  }

  private async enviarWhatsAppCloud(
    msg: MensajeNotificacion,
    phoneNumberId: string,
    accessToken: string,
  ): Promise<ResultadoNotificacion> {
    const telefonoLimpio = msg.destinatario.replace(/\D/g, '');
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`;
    const res = await this.postJson(
      url,
      {
        messaging_product: 'whatsapp',
        to: telefonoLimpio,
        type: 'text',
        text: { body: msg.cuerpo },
      },
      { Authorization: `Bearer ${accessToken}` },
      'WhatsApp Cloud API',
    );
    const data = (await res.json()) as { messages?: Array<{ id?: string }> };
    return {
      enviado: true,
      canal: 'WHATSAPP',
      destinatario: msg.destinatario,
      origen: 'WHATSAPP_CLOUD',
      referencia: data.messages?.[0]?.id ?? `WA-${Date.now()}`,
    };
  }

  private async enviarResendEmail(
    msg: MensajeNotificacion,
    apiKey: string,
    from: string,
  ): Promise<ResultadoNotificacion> {
    const res = await this.postJson(
      'https://api.resend.com/emails',
      {
        from,
        to: [msg.destinatario],
        subject: msg.asunto,
        text: msg.cuerpo,
      },
      { Authorization: `Bearer ${apiKey}` },
      'Resend Email API',
    );
    const data = (await res.json()) as { id?: string };
    return {
      enviado: true,
      canal: 'EMAIL',
      destinatario: msg.destinatario,
      origen: 'RESEND',
      referencia: data.id ?? `EMAIL-${Date.now()}`,
    };
  }

  private async enviarWebhook(
    msg: MensajeNotificacion,
    url: string,
  ): Promise<ResultadoNotificacion> {
    await this.postJson(url, msg, {}, `Webhook ${msg.canal}`);
    return {
      enviado: true,
      canal: msg.canal,
      destinatario: msg.destinatario,
      origen: 'WEBHOOK',
      referencia: `${msg.canal}-WH-${Date.now()}`,
    };
  }

  private async postJson(
    url: string,
    body: unknown,
    headersExtra: Record<string, string>,
    etiqueta: string,
  ): Promise<Response> {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headersExtra },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const detalle = await res.text().catch(() => '');
        throw new BadGatewayException(
          `${etiqueta} respondió HTTP ${res.status}${detalle ? `: ${detalle.slice(0, 180)}` : ''}.`,
        );
      }
      return res;
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      throw new ServiceUnavailableException(
        `No se pudo enviar mediante ${etiqueta}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
