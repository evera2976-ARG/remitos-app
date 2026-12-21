import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { crearRegexRemito } from '../domain';

export type ModoAnmat = 'simulado' | 'soap';
export type ModoLogistica = 'simulado' | 'real';
export type OperadorLogisticoConfig = 'OCA' | 'ANDREANI';
export type ModoIa = 'simulado' | 'gemini';
export type ModoNotificacion = 'simulado' | 'webhook' | 'real';

export interface IaConfig {
  modo: ModoIa;
  geminiApiKey: string;
  geminiModel: string;
  timeoutMs: number;
}

export interface NotificacionConfig {
  modo: ModoNotificacion;
  whatsappWebhookUrl: string;
  whatsappPhoneNumberId: string;
  whatsappAccessToken: string;
  twilioAccountSid: string;
  twilioAuthToken: string;
  twilioWhatsappFrom: string;
  twilioContentSid: string;
  emailWebhookUrl: string;
  resendApiKey: string;
  emailFrom: string;
}

export interface LogisticaConfig {
  modo: ModoLogistica;
  operadorDefault: OperadorLogisticoConfig;
  timeoutMs: number;
  oca: {
    wsUrl: string;
    usuario: string;
    password: string;
    cuit: string;
    operativa: string;
  };
  andreani: {
    apiUrl: string;
    usuario: string;
    password: string;
    contrato: string;
  };
}

export interface AnmatConfig {
  modo: ModoAnmat;
  wsUrl: string;
  wsUser: string;
  wsPassword: string;
  agenteUsuario: string;
  agentePassword: string;
  timeoutMs: number;
}

/**
 * Configuración tipada de reglas de negocio e integraciones para toda la API.
 * Centraliza el parseo de variables de entorno en un único lugar (DRY)
 * para evitar que varios servicios repitan defaults o conversiones.
 */
export class RemitosConfig {
  /** Patrón válido del remito intercompany (por defecto R1209 + 1 + 7 dígitos). */
  readonly regexIntercompany: RegExp;
  /** Patrón válido del remito del proveedor (por defecto R1213 + 8 dígitos). */
  readonly regexProveedor: RegExp;
  /** Si falta fecha del R1213, usa la fecha del R1209 como respaldo para medir tiempos. */
  readonly usarIntercompanySiFalta: boolean;
  /** Si es true, exige el R1213 antes de cargar la fecha de presentación. */
  readonly exigirProveedorParaPresentar: boolean;
  /** Mínimo de remitos medidos para ingresar al ranking Top 3 de duración por farmacia. */
  readonly minRemitosTop: number;
  /** Zona horaria de referencia para calcular el día de hoy sin desfases UTC. */
  readonly zonaHoraria: string;
  /** Parámetros de conexión al Web Service SOAP de ANMAT / PAMI (Trazamed). */
  readonly anmat: AnmatConfig;
  /** Parámetros de integración con operadores logísticos (OCA y Andreani). */
  readonly logistica: LogisticaConfig;
  /** Parámetros del módulo de IA (Gemini o simulado). */
  readonly ia: IaConfig;
  /** Parámetros del canal de notificaciones (WhatsApp / Email) del agente de retiro. */
  readonly notificacion: NotificacionConfig;

  constructor(config: ConfigService) {
    this.regexIntercompany = crearRegexRemito(
      config.get<string>('REMITO_REGEX') ?? '^R12091\\d{7}$',
    );
    this.regexProveedor = crearRegexRemito(
      config.get<string>('REMITO_PROVEEDOR_REGEX') ?? '^R1213\\d{8}$',
    );
    this.usarIntercompanySiFalta =
      config.get<string>('USAR_FECHA_INTERCOMPANY_SI_FALTA_PROVEEDOR') !== 'false';
    this.exigirProveedorParaPresentar =
      config.get<string>('EXIGIR_REMITO_PROVEEDOR_PARA_PRESENTAR') === 'true';

    const minTop = Number(config.get<string>('MIN_REMITOS_TOP_FARMACIAS') ?? 3);
    this.minRemitosTop = Number.isFinite(minTop) && minTop >= 1 ? minTop : 3;

    this.zonaHoraria = config.get<string>('TIMEZONE') ?? 'America/Argentina/Buenos_Aires';

    const modoCrudo = (config.get<string>('ANMAT_MODO') ?? 'simulado').trim().toLowerCase();
    const timeoutMs = Number(config.get<string>('ANMAT_TIMEOUT_MS') ?? 8000);
    this.anmat = {
      modo: modoCrudo === 'soap' ? 'soap' : 'simulado',
      wsUrl:
        config.get<string>('ANMAT_WS_URL') ??
        'https://servicios.pami.org.ar/trazamed.WebService',
      wsUser: config.get<string>('ANMAT_WS_USER') ?? 'testwservice',
      wsPassword: config.get<string>('ANMAT_WS_PASSWORD') ?? 'testwservicepsw',
      agenteUsuario: config.get<string>('ANMAT_AGENTE_USUARIO') ?? '',
      agentePassword: config.get<string>('ANMAT_AGENTE_PASSWORD') ?? '',
      timeoutMs: Number.isFinite(timeoutMs) && timeoutMs >= 1000 ? timeoutMs : 8000,
    };

    const modoLogistica = (config.get<string>('LOGISTICA_MODO') ?? 'simulado').trim().toLowerCase();
    const opDefault = (config.get<string>('LOGISTICA_OPERADOR_DEFAULT') ?? 'OCA')
      .trim()
      .toUpperCase();
    const logisticaTimeout = Number(config.get<string>('LOGISTICA_TIMEOUT_MS') ?? 8000);
    this.logistica = {
      modo: modoLogistica === 'real' ? 'real' : 'simulado',
      operadorDefault: opDefault === 'ANDREANI' ? 'ANDREANI' : 'OCA',
      timeoutMs: Number.isFinite(logisticaTimeout) && logisticaTimeout >= 1000 ? logisticaTimeout : 8000,
      oca: {
        wsUrl:
          config.get<string>('OCA_WS_URL') ??
          'https://webservice.oca.com.ar/ePak_Tracking/Oep_TrackEPak.asmx',
        usuario: config.get<string>('OCA_USUARIO') ?? '',
        password: config.get<string>('OCA_PASSWORD') ?? '',
        cuit: config.get<string>('OCA_CUIT') ?? '',
        operativa: config.get<string>('OCA_OPERATIVA') ?? '',
      },
      andreani: {
        apiUrl: config.get<string>('ANDREANI_API_URL') ?? 'https://apisqa.andreani.com',
        usuario: config.get<string>('ANDREANI_USUARIO') ?? '',
        password: config.get<string>('ANDREANI_PASSWORD') ?? '',
        contrato: config.get<string>('ANDREANI_CONTRATO') ?? '',
      },
    };

    const modoIa = (config.get<string>('IA_MODO') ?? 'simulado').trim().toLowerCase();
    const iaTimeout = Number(config.get<string>('IA_TIMEOUT_MS') ?? 45000);
    this.ia = {
      modo: modoIa === 'gemini' ? 'gemini' : 'simulado',
      geminiApiKey: config.get<string>('GEMINI_API_KEY') ?? '',
      geminiModel: config.get<string>('GEMINI_MODEL') ?? 'gemini-2.5-flash',
      timeoutMs: Number.isFinite(iaTimeout) && iaTimeout >= 1000 ? iaTimeout : 45000,
    };

    const modoNotif = (config.get<string>('NOTIFICACION_MODO') ?? 'simulado')
      .trim()
      .toLowerCase();
    this.notificacion = {
      modo: modoNotif === 'real' ? 'real' : modoNotif === 'webhook' ? 'webhook' : 'simulado',
      whatsappWebhookUrl: config.get<string>('NOTIFICACION_WHATSAPP_WEBHOOK_URL') ?? '',
      whatsappPhoneNumberId: config.get<string>('WHATSAPP_PHONE_NUMBER_ID') ?? '',
      whatsappAccessToken: config.get<string>('WHATSAPP_ACCESS_TOKEN') ?? '',
      twilioAccountSid: config.get<string>('TWILIO_ACCOUNT_SID') ?? '',
      twilioAuthToken: config.get<string>('TWILIO_AUTH_TOKEN') ?? '',
      twilioWhatsappFrom:
        config.get<string>('TWILIO_WHATSAPP_FROM') ?? 'whatsapp:+14155238886',
      twilioContentSid: config.get<string>('TWILIO_CONTENT_SID') ?? '',
      emailWebhookUrl: config.get<string>('NOTIFICACION_EMAIL_WEBHOOK_URL') ?? '',
      resendApiKey: config.get<string>('RESEND_API_KEY') ?? '',
      emailFrom: config.get<string>('EMAIL_FROM') ?? 'Remitos App <onboarding@resend.dev>',
    };
  }
}

/** Módulo global que expone `RemitosConfig` mediante un Factory Provider. */
@Global()
@Module({
  providers: [
    {
      provide: RemitosConfig,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new RemitosConfig(config),
    },
  ],
  exports: [RemitosConfig],
})
export class RemitosConfigModule {}
