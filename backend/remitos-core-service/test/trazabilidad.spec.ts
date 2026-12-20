import { ConfigService } from '@nestjs/config';
import { RemitosConfig } from '../src/config/remitos-config';
import { AnmatSimuladoAdapter } from '../src/trazabilidad/anmat-simulado.adapter';
import {
  AnmatSoapAdapter,
  construirEnvelopeGetTransacciones,
  mapearEstadoAnmat,
  parsearRespuestaGetTransacciones,
} from '../src/trazabilidad/anmat-soap.adapter';
import { ConsultaTrazabilidadContexto } from '../src/trazabilidad/trazabilidad.port';

describe('Trazabilidad ANMAT', () => {
  const contextoBase: ConsultaTrazabilidadContexto = {
    numeroInterno: 'R120910000025',
    numeroProveedor: 'R121300000025',
    fechaRemitoIso: '2026-10-12',
    fechaPresentacionIso: null,
    estadoRemito: 'En curso',
    itemsConSerie: [
      { itemId: 1, sku: 'MED-001', medicamento: 'Med A', serie: 'SERIE-111' },
      { itemId: 2, sku: 'MED-002', medicamento: 'Med B', serie: 'SERIE-222' },
      { itemId: 3, sku: 'MED-003', medicamento: 'Med C', serie: 'SERIE-333' },
    ],
  };

  describe('SOAP XML builder & parser', () => {
    it('construye el envelope SOAP con WS-Security y escapado XML', () => {
      const xml = construirEnvelopeGetTransacciones({
        wsUser: 'testwservice',
        wsPassword: 'testwservicepsw',
        agenteUsuario: 'AGENTE&1',
        agentePassword: 'CLAVE<1>',
        idEstado: 1,
        numeroRemito: 'R121300000025',
        pagina: 2,
      });

      expect(xml).toContain('<wsse:Username>testwservice</wsse:Username>');
      expect(xml).toContain('testwservicepsw');
      expect(xml).toContain('<ns1:getTransaccionesWS>');
      expect(xml).toContain('<arg0>AGENTE&amp;1</arg0>');
      expect(xml).toContain('<arg1>CLAVE&lt;1&gt;</arg1>');
      expect(xml).toContain('<arg13>R121300000025</arg13>');
      expect(xml).toContain('<arg15>1</arg15>');
      expect(xml).toContain('<arg16>2</arg16>');
    });

    it('parsea TransaccionesWSResult con movimientos INFORMADA (1), CONFIRMADA (3) e ignora otros estados', () => {
      const xmlRespuesta = `<?xml version="1.0" encoding="UTF-8"?>
      <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
        <soap:Body>
          <ns2:getTransaccionesWSResponse xmlns:ns2="http://business.mywebservice.inssjp.com/">
            <return>
              <hay_error>false</hay_error>
              <list>
                <_id_transaccion>1001</_id_transaccion>
                <_f_evento>12/10/2026 09:00:00</_f_evento>
                <_f_transaccion>12/10/2026 09:01:00</_f_transaccion>
                <_gtin>07790001000011</_gtin>
                <_lote>L100</_lote>
                <_numero_serial>SERIE-111</_numero_serial>
                <_id_evento>101</_id_evento>
                <_d_evento>Envío a establecimiento</_d_evento>
                <_gln_origen>7790001</_gln_origen>
                <_razon_social_origen>Drogueria Sur</_razon_social_origen>
                <_gln_destino>7790002</_gln_destino>
                <_razon_social_destino>Farmacia Norte</_razon_social_destino>
                <_n_remito>R121300000025</_n_remito>
                <_id_estado>1</_id_estado>
              </list>
              <list>
                <_id_transaccion>1002</_id_transaccion>
                <_f_evento>13/10/2026 11:00:00</_f_evento>
                <_f_transaccion>13/10/2026 11:02:00</_f_transaccion>
                <_numero_serial>SERIE-222</_numero_serial>
                <_d_evento>Recepción confirmada</_d_evento>
                <_id_estado>3</_id_estado>
              </list>
              <list>
                <_id_transaccion>1003</_id_transaccion>
                <_numero_serial>SERIE-333</_numero_serial>
                <_id_estado>2</_id_estado>
              </list>
            </return>
          </ns2:getTransaccionesWSResponse>
        </soap:Body>
      </soap:Envelope>`;

      const parsed = parsearRespuestaGetTransacciones(xmlRespuesta);
      expect(parsed.hayError).toBe(false);
      expect(parsed.errores).toHaveLength(0);
      expect(parsed.transacciones).toHaveLength(3);
      expect(mapearEstadoAnmat(parsed.transacciones[0].idEstado)).toBe('INFORMADA');
      expect(mapearEstadoAnmat(parsed.transacciones[1].idEstado)).toBe('CONFIRMADA');
      expect(mapearEstadoAnmat(parsed.transacciones[2].idEstado)).toBeNull();
    });

    it('detecta hay_error=true y extrae códigos WebServiceError', () => {
      const xmlError = `
      <return>
        <hay_error>true</hay_error>
        <errores>
          <c_error>1002</c_error>
          <d_error>Usuario o contraseña de agente inválidos</d_error>
        </errores>
      </return>`;

      const parsed = parsearRespuestaGetTransacciones(xmlError);
      expect(parsed.hayError).toBe(true);
      expect(parsed.errores).toEqual([
        { codigo: '1002', descripcion: 'Usuario o contraseña de agente inválidos' },
      ]);
    });
  });

  describe('AnmatSoapAdapter', () => {
    const originalFetch = global.fetch;

    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('consulta estados 1 y 3 y clasifica las series en INFORMADA, CONFIRMADA y SIN_MOVIMIENTOS', async () => {
      const config = new RemitosConfig({
        get: (k: string) =>
          ({
            ANMAT_MODO: 'soap',
            ANMAT_WS_URL: 'https://servicios.pami.org.ar/trazamed.WebService',
            ANMAT_WS_USER: 'testwservice',
            ANMAT_WS_PASSWORD: 'testwservicepsw',
            ANMAT_AGENTE_USUARIO: 'usuario_prueba',
            ANMAT_AGENTE_PASSWORD: 'clave_prueba',
          })[k],
      } as unknown as ConfigService);

      global.fetch = jest.fn(async (_url, init) => {
        const body = String(init?.body ?? '');
        const esInformada = body.includes('<arg15>1</arg15>');
        const xml = esInformada
          ? `<return><hay_error>false</hay_error><list><_id_transaccion>10</_id_transaccion><_numero_serial>SERIE-111</_numero_serial><_d_evento>Envío</_d_evento><_id_estado>1</_id_estado></list></return>`
          : `<return><hay_error>false</hay_error><list><_id_transaccion>20</_id_transaccion><_numero_serial>SERIE-222</_numero_serial><_d_evento>Recepción</_d_evento><_id_estado>3</_id_estado></list></return>`;
        return {
          ok: true,
          status: 200,
          text: async () => xml,
        } as Response;
      });

      const adapter = new AnmatSoapAdapter(config);
      const resultado = await adapter.consultarRemito(contextoBase);

      expect(resultado.origen).toBe('ANMAT_TEST');
      expect(resultado.resumen).toEqual({
        totalSeries: 3,
        informadas: 1,
        confirmadas: 1,
        sinMovimientos: 1,
      });
      expect(resultado.series.find((s) => s.serie === 'SERIE-111')?.estadoActual).toBe('INFORMADA');
      expect(resultado.series.find((s) => s.serie === 'SERIE-222')?.estadoActual).toBe('CONFIRMADA');
      expect(resultado.series.find((s) => s.serie === 'SERIE-333')?.estadoActual).toBe('SIN_MOVIMIENTOS');
    });
  });

  describe('AnmatSimuladoAdapter', () => {
    it('simula movimientos INFORMADA y CONFIRMADA de forma determinística', async () => {
      const adapter = new AnmatSimuladoAdapter();
      const resultado = await adapter.consultarRemito({
        ...contextoBase,
        fechaPresentacionIso: '2026-10-15',
      });

      expect(resultado.origen).toBe('SIMULADO');
      expect(resultado.resumen.totalSeries).toBe(3);
      expect(resultado.resumen.confirmadas).toBe(3);
      expect(resultado.series[0].tieneInformada).toBe(true);
      expect(resultado.series[0].tieneConfirmada).toBe(true);
      expect(resultado.series[0].movimientos.map((m) => m.estado)).toEqual([
        'INFORMADA',
        'CONFIRMADA',
      ]);
    });
  });
});
