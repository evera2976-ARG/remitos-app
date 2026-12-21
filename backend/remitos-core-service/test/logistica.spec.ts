import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RemitosConfig } from '../src/config/remitos-config';
import { generarEtiquetaPdf } from '../src/logistica/etiqueta-pdf.util';
import { AndreaniAdapter } from '../src/logistica/andreani.adapter';
import {
  LogisticaStrategy,
  OperadorLogistico,
} from '../src/logistica/logistica.port';
import { LogisticaService } from '../src/logistica/logistica.service';
import { OcaAdapter } from '../src/logistica/oca.adapter';
import { RemitosRepository } from '../src/remitos/remitos.repository';

describe('Logística (Adapter + Strategy: OCA / Andreani)', () => {
  const crearConfig = (overrides: Record<string, string> = {}) =>
    new RemitosConfig({
      get: (k: string) =>
        ({
          LOGISTICA_MODO: 'simulado',
          LOGISTICA_OPERADOR_DEFAULT: 'OCA',
          ...overrides,
        })[k],
    } as unknown as ConfigService);

  const remitoMock = {
    numero: 'R120910000025',
    remitoProveedor: 'R121300000025',
    fechaRemito: new Date('2026-10-12T00:00:00.000Z'),
    fechaPresentacion: null,
    farmacia: {
      nombre: 'Farmacia Central',
      localidad: { nombre: 'Localidad Uno', provincia: { nombre: 'Buenos Aires' } },
    },
    afiliado: { nombre: 'Afiliado 1001' },
  };

  const repoMock = {
    buscarPorNumero: jest.fn(async (n: string) =>
      n === 'R120910000025' ? remitoMock : null,
    ),
  } as unknown as RemitosRepository;

  it('alterna dinámicamente entre OCA (default) y ANDREANI (Strategy)', async () => {
    const config = crearConfig();
    const oca = new OcaAdapter(config);
    const andreani = new AndreaniAdapter(config);
    const estrategias = new Map<OperadorLogistico, LogisticaStrategy>([
      [oca.operador, oca],
      [andreani.operador, andreani],
    ]);
    const service = new LogisticaService(repoMock, config, estrategias);

    const trackOca = await service.consultarTracking('R120910000025');
    expect(trackOca.operador).toBe('OCA');
    expect(trackOca.origen).toBe('SIMULADO');
    expect(trackOca.eventos.length).toBeGreaterThanOrEqual(2);

    const trackAndreani = await service.consultarTracking('R120910000025', 'ANDREANI');
    expect(trackAndreani.operador).toBe('ANDREANI');
    expect(trackAndreani.numeroEnvio).toBe('AND-R120910000025');

    const retiroAndreani = await service.crearRetiro('R120910000025', {
      operador: 'ANDREANI',
      bultos: 2,
      pesoKg: 3.5,
    });
    expect(retiroAndreani.operador).toBe('ANDREANI');
    expect(retiroAndreani.estado).toBe('SOLICITADO');
    expect(retiroAndreani.etiquetaFormato).toBe('PDF');
    expect(retiroAndreani.etiquetaUrl).toBe('/remitos-back/remitos/R120910000025/logistica/etiqueta');

    const pdf = generarEtiquetaPdf({
      operador: 'OCA',
      ordenRetiro: 'OR-OCA-000025',
      numeroEnvio: 'OCA-R120910000025',
      numeroInterno: 'R120910000025',
      numeroProveedor: null,
      farmacia: 'Farmacia Central',
      localidad: 'Localidad Uno',
      provincia: 'Buenos Aires',
      afiliado: 'Afiliado 1001',
      estado: 'SOLICITADO',
      fecha: '2026-12-20',
    });
    expect(pdf.subarray(0, 8).toString('ascii')).toBe('%PDF-1.4');
  });

  it('rechaza un operador no soportado con 400 y remito inexistente con 404', async () => {
    const config = crearConfig();
    const oca = new OcaAdapter(config);
    const service = new LogisticaService(
      repoMock,
      config,
      new Map([[oca.operador, oca]]),
    );

    await expect(
      service.consultarTracking('R120910000025', 'OTRO'),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.consultarTracking('R12099999999', 'OCA'),
    ).rejects.toThrow(NotFoundException);
  });

  it('permite cancelar si está SOLICITADO y rechaza con 400 si ya fue retirado (EN_TRANSITO / ENTREGADO)', async () => {
    const config = crearConfig();
    const oca = new OcaAdapter(config);
    const repoEstados = {
      buscarPorNumero: jest
        .fn()
        .mockResolvedValueOnce({
          ...remitoMock,
          logisticaOperador: 'OCA',
          logisticaOrdenRetiro: 'OR-OCA-000025',
          logisticaNumeroEnvio: 'OCA-R120910000025',
          logisticaEstado: 'SOLICITADO',
        })
        .mockResolvedValueOnce({
          ...remitoMock,
          logisticaOperador: 'OCA',
          logisticaOrdenRetiro: 'OR-OCA-000025',
          logisticaNumeroEnvio: 'OCA-R120910000025',
          logisticaEstado: 'EN_TRANSITO',
        }),
      actualizarLogistica: jest.fn(),
    } as unknown as RemitosRepository;

    const service = new LogisticaService(
      repoEstados,
      config,
      new Map([[oca.operador, oca]]),
    );

    const cancelada = await service.cancelarRetiro('R120910000025');
    expect(cancelada.cancelado).toBe(true);

    await expect(service.cancelarRetiro('R120910000025')).rejects.toThrow(
      BadRequestException,
    );
  });

  describe('Modo real (HTTP/SOAP mockeado)', () => {
    const originalFetch = global.fetch;

    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('OcaAdapter invoca SOAP en modo real y devuelve origen OCA_WS', async () => {
      const config = crearConfig({
        LOGISTICA_MODO: 'real',
        OCA_CUIT: '30-12345678-9',
        OCA_USUARIO: 'usr',
        OCA_PASSWORD: 'psw',
        OCA_OPERATIVA: '123456',
      });
      global.fetch = jest.fn(async () => ({ ok: true, status: 200, text: async () => '<ok/>' }) as Response);

      const adapter = new OcaAdapter(config);
      const res = await adapter.crearRetiro({
        numeroInterno: 'R120910000025',
        numeroProveedor: null,
        farmacia: 'Farmacia Central',
        localidad: 'Localidad Uno',
        provincia: 'Buenos Aires',
        afiliado: 'Afiliado 1',
        bultos: 1,
        pesoKg: 1.2,
      });
      expect(res.origen).toBe('OCA_WS');
      expect(res.ordenRetiro).toContain('OR-OCA-');
    });

    it('AndreaniAdapter autentica /login e invoca /v2/ordenes-de-envio en modo real', async () => {
      const config = crearConfig({
        LOGISTICA_MODO: 'real',
        ANDREANI_USUARIO: 'usr',
        ANDREANI_PASSWORD: 'psw',
        ANDREANI_CONTRATO: '400006709',
      });
      global.fetch = jest.fn(async (url) => {
        if (String(url).endsWith('/login')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers({ 'x-authorization-token': 'tok-123' }),
          } as Response;
        }
        return { ok: true, status: 201, headers: new Headers() } as Response;
      });

      const adapter = new AndreaniAdapter(config);
      const res = await adapter.crearRetiro({
        numeroInterno: 'R120910000025',
        numeroProveedor: null,
        farmacia: 'Farmacia Central',
        localidad: 'Localidad Uno',
        provincia: 'Buenos Aires',
        afiliado: 'Afiliado 1',
        bultos: 1,
        pesoKg: 2,
      });
      expect(res.origen).toBe('ANDREANI_API');
      expect(res.etiquetaUrl).toContain('/v2/ordenes-de-envio/AND-R120910000025/etiquetas');
    });
  });
});
