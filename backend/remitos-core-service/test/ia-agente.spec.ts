import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AgenteRetiroService } from '../src/agente-retiro/agente-retiro.service';
import {
  SimuladoNotificacionAdapter,
  WebhookNotificacionAdapter,
} from '../src/agente-retiro/notificacion.port';
import { RemitosConfig } from '../src/config/remitos-config';
import { GeminiIaAdapter } from '../src/ia/gemini-ia.adapter';
import { IaSimuladoAdapter } from '../src/ia/ia-simulado.adapter';
import { LogisticaService } from '../src/logistica/logistica.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { RemitosRepository } from '../src/remitos/remitos.repository';

describe('Módulo IA y Agente de Retiro', () => {
  describe('IaSimuladoAdapter', () => {
    const adapter = new IaSimuladoAdapter();

    it('extrae R1213, fecha, SKU y serie desde texto de remito', async () => {
      const res = await adapter.extraerRemito({
        textoCrudo: 'Remito R121300000456 Fecha 2026-12-20 Farmacia San Martin SKU-0002 SERIE-9988',
      });
      expect(res.origen).toBe('SIMULADO');
      expect(res.remitoProveedor).toBe('R121300000456');
      expect(res.fechaRemitoProveedor).toBe('2026-12-20');
      expect(res.farmaciaNombre).toBe('Farmacia San Martín');
      expect(res.items[0].sku).toBe('SKU-0002');
      expect(res.items[0].serieTrazabilidad).toBe('SERIE-9988');
    });

    it('interpreta una consulta en lenguaje natural a filtros estructurados', async () => {
      const res = await adapter.interpretarConsulta(
        'Mostrame los remitos con inconvenientes sin presentar ordenados por demora',
      );
      expect(res.filtros.inconvenientes).toBe('true');
      expect(res.filtros.situacion).toBe('SIN_PRESENTAR');
      expect(res.filtros.orden).toBe('demora');
    });

    it('clasifica inconvenientes de receta y trazabilidad ANMAT', async () => {
      const receta = await adapter.clasificarInconveniente({
        detalleInconvenientes: 'Falta firma del afiliado en la receta',
      });
      expect(receta.categoria).toBe('RECETA_INCOMPLETA');
      expect(receta.severidad).toBe('ALTA');

      const anmat = await adapter.clasificarInconveniente({
        obsRed: 'Serie informada sin confirmar en ANMAT',
      });
      expect(anmat.categoria).toBe('TRAZABILIDAD_ANMAT');
    });
  });

  describe('GeminiIaAdapter (HTTP mockeado)', () => {
    const originalFetch = global.fetch;
    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('invoca Gemini API con responseMimeType application/json', async () => {
      const config = new RemitosConfig({
        get: (k: string) =>
          ({
            IA_MODO: 'gemini',
            GEMINI_API_KEY: 'test-key',
            GEMINI_MODEL: 'gemini-2.5-flash',
          })[k],
      } as unknown as ConfigService);

      global.fetch = jest.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      interpretacion: 'Filtro por demora',
                      filtros: { orden: 'demora' },
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }) as Response);

      const adapter = new GeminiIaAdapter(config);
      const res = await adapter.interpretarConsulta('remitos demorados');
      expect(res.origen).toBe('GEMINI');
      expect(res.filtros.orden).toBe('demora');
    });
  });

  describe('AgenteRetiroService', () => {
    it('rechaza contactar si el remito no fue dispensado al paciente', async () => {
      const repo = {
        buscarPorNumero: jest.fn(async () => ({
          id: 1,
          numero: 'R120910000025',
          retiroAfiliado: null,
          fechaConfPaciente: null,
          fechaPresentacion: null,
          estadoManual: null,
        })),
      } as unknown as RemitosRepository;

      const agente = new AgenteRetiroService(
        {} as PrismaService,
        repo,
        {} as LogisticaService,
        new SimuladoNotificacionAdapter(),
      );

      await expect(
        agente.contactarFarmacia('R120910000025', { canal: 'WHATSAPP' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('contacta por WhatsApp cuando está dispensado y luego genera orden al confirmar', async () => {
      const repo = {
        buscarPorNumero: jest.fn(async () => ({
          id: 1,
          numero: 'R120910000025',
          retiroAfiliado: new Date('2026-12-19'),
          fechaConfPaciente: null,
          fechaPresentacion: null,
          estadoManual: null,
          telefono: '+5491144445555',
          farmacia: { nombre: 'Farmacia Central' },
          afiliado: { nombre: 'Afiliado 1001' },
        })),
      } as unknown as RemitosRepository;

      const prisma = {
        coordinacionRetiro: {
          create: jest.fn(async ({ data }) => ({ id: 10, ...data })),
          findFirst: jest.fn(async () => ({
            id: 10,
            remitoId: 1,
            canal: 'WHATSAPP',
            destinatario: '+5491144445555',
            operadorLogistico: 'OCA',
            estado: 'CONTACTADA',
          })),
          update: jest.fn(async ({ data }) => ({ id: 10, ...data })),
        },
      } as unknown as PrismaService;

      const logistica = {
        crearRetiro: jest.fn(async () => ({
          operador: 'OCA',
          ordenRetiro: 'OR-OCA-000025',
          numeroEnvio: 'OCA-R120910000025',
          etiquetaUrl: '/remitos-back/remitos/R120910000025/logistica/etiqueta',
        })),
      } as unknown as LogisticaService;

      const agente = new AgenteRetiroService(
        prisma,
        repo,
        logistica,
        new SimuladoNotificacionAdapter(),
      );

      const contacto = await agente.contactarFarmacia('R120910000025', {
        canal: 'WHATSAPP',
      });
      expect(contacto.coordinacion.estado).toBe('CONTACTADA');
      expect(contacto.envio.canal).toBe('WHATSAPP');

      const confirmado = await agente.confirmarYGenerarRetiro('R120910000025', {
        respuestaFarmacia: 'Pueden retirar hoy',
      });
      expect(confirmado.coordinacion.estado).toBe('ORDEN_ENVIADA');
      expect(confirmado.retiro.ordenRetiro).toBe('OR-OCA-000025');
      expect(confirmado.envioOrden.enviado).toBe(true);
    });
  });

  describe('WebhookNotificacionAdapter (Meta WhatsApp Cloud / Resend)', () => {
    const originalFetch = global.fetch;
    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('envía WhatsApp por Meta Cloud API cuando WHATSAPP_PHONE_NUMBER_ID y TOKEN están configurados', async () => {
      const config = new RemitosConfig({
        get: (k: string) =>
          ({
            NOTIFICACION_MODO: 'real',
            WHATSAPP_PHONE_NUMBER_ID: '123456789',
            WHATSAPP_ACCESS_TOKEN: 'meta-token',
          })[k],
      } as unknown as ConfigService);

      global.fetch = jest.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ messages: [{ id: 'wamid.123' }] }),
      }) as Response);

      const adapter = new WebhookNotificacionAdapter(config);
      const res = await adapter.enviar({
        canal: 'WHATSAPP',
        destinatario: '+541124066973',
        asunto: 'Retiro',
        cuerpo: 'Hola farmacia',
      });
      expect(res.origen).toBe('WHATSAPP_CLOUD');
      expect(res.referencia).toBe('wamid.123');
    });

    it('envía Email por Resend API cuando RESEND_API_KEY está configurado', async () => {
      const config = new RemitosConfig({
        get: (k: string) =>
          ({
            NOTIFICACION_MODO: 'real',
            RESEND_API_KEY: 're_test_123',
          })[k],
      } as unknown as ConfigService);

      global.fetch = jest.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ id: 'email_123' }),
      }) as Response);

      const adapter = new WebhookNotificacionAdapter(config);
      const res = await adapter.enviar({
        canal: 'EMAIL',
        destinatario: 'farmacia@ejemplo.com',
        asunto: 'Retiro',
        cuerpo: 'Hola farmacia',
      });
      expect(res.origen).toBe('RESEND');
      expect(res.referencia).toBe('email_123');
    });

    it('envía WhatsApp por Twilio API cuando TWILIO_ACCOUNT_SID y AUTH_TOKEN están configurados', async () => {
      const config = new RemitosConfig({
        get: (k: string) =>
          ({
            NOTIFICACION_MODO: 'real',
            TWILIO_ACCOUNT_SID: 'AC123',
            TWILIO_AUTH_TOKEN: 'tok-twilio',
            TWILIO_WHATSAPP_FROM: 'whatsapp:+14155238886',
          })[k],
      } as unknown as ConfigService);

      global.fetch = jest.fn(async () => ({
        ok: true,
        status: 201,
        json: async () => ({ sid: 'SM123' }),
      }) as Response);

      const adapter = new WebhookNotificacionAdapter(config);
      const res = await adapter.enviar({
        canal: 'WHATSAPP',
        destinatario: '+5491124066973',
        asunto: 'Retiro',
        cuerpo: 'Hola farmacia',
      });
      expect(res.origen).toBe('TWILIO');
      expect(res.referencia).toBe('SM123');
    });
  });
});
