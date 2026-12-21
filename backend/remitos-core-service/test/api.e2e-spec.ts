import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { API, conToken, crearApp, iniciarSesion, numeroTest, PREFIJO_TEST } from './helpers';

/**
 * Pruebas de punta a punta: peticiones HTTP reales contra la API y la base.
 * Requisitos: base levantada y con el seed (npm run db:up && npm run prisma:seed).
 */
describe('API de remitos (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: string;
  let lectura: string;
  let farmaciaId: number;
  let afiliadoId: number;
  let medicamentoId: number;

  const N1 = numeroTest(1);
  const api = () => request(app.getHttpServer());
  const limpiar = () =>
    prisma.remito.deleteMany({ where: { numero: { startsWith: PREFIJO_TEST } } });

  const payload = (numero: string) => ({
    numero,
    remitoProveedor: numero === N1 ? 'R121399000001' : undefined,
    fechaRemitoProveedor: numero === N1 ? '2026-03-03' : undefined,
    telefono: '+54 9 3584 123456',
    farmaciaId,
    afiliadoId,
    fechaRemito: '2026-03-02',
    oc: 'OC-TEST',
    items: [{ medicamentoId, cantidad: 2, serieTrazabilidad: 'SER-TEST-1' }],
  });

  beforeAll(async () => {
    app = await crearApp();
    prisma = app.get(PrismaService);
    await limpiar();

    admin = await iniciarSesion(app, 'admin@demo.com');
    lectura = await iniciarSesion(app, 'lectura@demo.com');

    const farmacias = await api().get(`${API}/farmacias`).set(conToken(admin)).expect(200);
    const afiliados = await api().get(`${API}/afiliados`).set(conToken(admin)).expect(200);
    const medicamentos = await api().get(`${API}/medicamentos`).set(conToken(admin)).expect(200);
    farmaciaId = farmacias.body[0].id;
    afiliadoId = afiliados.body[0].id;
    medicamentoId = medicamentos.body[0].id;
  });

  afterAll(async () => {
    await limpiar(); // el borrado en cascada también elimina ítems y auditoría
    await app.close();
  });

  describe('Autenticación', () => {
    it('/health responde 200 sin token', async () => {
      const res = await api().get(`${API}/health`).expect(200);
      expect(res.body.estado).toBe('ok');
    });

    it('login correcto devuelve un token', async () => {
      const res = await api()
        .post(`${API}/auth/login`)
        .send({ email: 'admin@demo.com', password: 'Demo1234!' })
        .expect(200);
      expect(typeof res.body.token).toBe('string');
    });

    it('login con clave incorrecta responde 401', async () => {
      await api()
        .post(`${API}/auth/login`)
        .send({ email: 'admin@demo.com', password: 'incorrecta' })
        .expect(401);
    });

    it('login con email mal formado responde 400', async () => {
      await api().post(`${API}/auth/login`).send({ email: 'no-es-un-email', password: 'x' }).expect(400);
    });

    it('sin token, la API responde 401', async () => {
      await api().get(`${API}/remitos/${N1}`).expect(401);
      await api().get(`${API}/consultas`).expect(401);
    });

    it('con token inválido responde 401', async () => {
      await api().get(`${API}/consultas`).set(conToken('token.falso.xyz')).expect(401);
    });

    it('/auth/me devuelve el usuario logueado', async () => {
      const res = await api().get(`${API}/auth/me`).set(conToken(admin)).expect(200);
      expect(res.body.rol).toBe('ADMIN');
    });
  });

  describe('Roles', () => {
    it('LECTURA puede consultar un remito de demo', async () => {
      await api().get(`${API}/remitos/R120910000001`).set(conToken(lectura)).expect(200);
    });

    it('LECTURA no puede crear remitos (403)', async () => {
      await api().post(`${API}/remitos`).set(conToken(lectura)).send(payload(N1)).expect(403);
    });

    it('LECTURA no puede modificar remitos (403)', async () => {
      await api()
        .patch(`${API}/remitos/R120910000001`)
        .set(conToken(lectura))
        .send({ oc: 'X' })
        .expect(403);
    });

    it('LECTURA no puede crear afiliados (403)', async () => {
      await api()
        .post(`${API}/afiliados`)
        .set(conToken(lectura))
        .send({ nombre: 'Persona Prueba', obraSocialId: 1 })
        .expect(403);
    });
  });

  describe('Alta de remitos (ADMIN)', () => {
    it('crea un remito con sus medicamentos', async () => {
      const res = await api().post(`${API}/remitos`).set(conToken(admin)).send(payload(N1)).expect(201);
      expect(res.body.numero).toBe(N1);
      expect(res.body.estado).toBe('PEDIDO NUEVO');
      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0].serieTrazabilidad).toBe('SER-TEST-1');
    });

    it('un número repetido responde 409', async () => {
      await api().post(`${API}/remitos`).set(conToken(admin)).send(payload(N1)).expect(409);
    });

    it('un número con formato inválido responde 400', async () => {
      await api().post(`${API}/remitos`).set(conToken(admin)).send(payload('R12')).expect(400);
    });

    it('un campo que no existe en el DTO responde 400', async () => {
      await api()
        .post(`${API}/remitos`)
        .set(conToken(admin))
        .send({ ...payload(numeroTest(2)), campoInventado: 1 })
        .expect(400);
    });

    it('una fecha inexistente responde 400', async () => {
      await api()
        .post(`${API}/remitos`)
        .set(conToken(admin))
        .send({ ...payload(numeroTest(2)), fechaRemito: '2026-02-31' })
        .expect(400);
    });
  });

  describe('Búsqueda', () => {
    it('encuentra un remito por su número completo (R1209 o R1213)', async () => {
      const res = await api().get(`${API}/remitos/${N1}`).set(conToken(admin)).expect(200);
      expect(res.body.numero).toBe(N1);
      const resProv = await api().get(`${API}/remitos/R1213-99000001`).set(conToken(admin)).expect(200);
      expect(resProv.body.numero).toBe(N1);
    });

    it('un remito inexistente responde 404', async () => {
      await api().get(`${API}/remitos/${numeroTest(999)}`).set(conToken(admin)).expect(404);
    });

    it('encuentra un remito por sus últimos dígitos', async () => {
      const res = await api().get(`${API}/remitos?q=900001`).set(conToken(admin)).expect(200);
      expect(res.body.map((r: { numero: string }) => r.numero)).toContain(N1);
    });

    it('buscar por "R1213" lista remitos con remito del proveedor', async () => {
      const res = await api().get(`${API}/remitos?q=R1213`).set(conToken(admin)).expect(200);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body.every((r: { remitoProveedor: string | null }) => Boolean(r.remitoProveedor))).toBe(true);
    });

    it('si R1209 termina distinto que R1213, al buscar por dígitos prioriza R1213 sobre R1209', async () => {
      const rA = numeroTest(504); // R120919900504 asociado a R121399000505
      const rB = numeroTest(505); // R120919900505 asociado a R121399000506
      await api()
        .post(`${API}/remitos`)
        .set(conToken(admin))
        .send({ ...payload(rA), remitoProveedor: 'R121399000505', fechaRemitoProveedor: '2026-03-03' })
        .expect(201);
      await api()
        .post(`${API}/remitos`)
        .set(conToken(admin))
        .send({ ...payload(rB), remitoProveedor: 'R121399000506', fechaRemitoProveedor: '2026-03-03' })
        .expect(201);

      // Al buscar "00505", prioriza el R121399000505 (rA) y no se confunde con R120919900505 (rB)
      const resProv = await api().get(`${API}/remitos?q=00505`).set(conToken(admin)).expect(200);
      expect(resProv.body.map((r: { numero: string }) => r.numero)).toEqual([rA]);

      // Al buscar "00504", como ningún R1213 termina en 00504, encuentra por R1209 (rA)
      const resInter = await api().get(`${API}/remitos?q=00504`).set(conToken(admin)).expect(200);
      expect(resInter.body.map((r: { numero: string }) => r.numero)).toEqual([rA]);

      // Con prefijo R1209-00505 busca explícitamente en R1209 (rB)
      const resPref = await api().get(`${API}/remitos?q=R1209-00505`).set(conToken(admin)).expect(200);
      expect(resPref.body.map((r: { numero: string }) => r.numero)).toEqual([rB]);
    });
  });

  describe('Actualización y auditoría (ADMIN)', () => {
    it('actualizar fechas recalcula el estado y informa los cambios', async () => {
      const res = await api()
        .patch(`${API}/remitos/${N1}`)
        .set(conToken(admin))
        .send({ fechaConfPaciente: '2026-03-05', obsRed: 'prueba' })
        .expect(200);
      expect(res.body.estado).toBe('PARA PRESENTAR');
      expect(res.body.cambios.length).toBeGreaterThan(0);
    });

    it('enviar null vacía el campo', async () => {
      const res = await api().patch(`${API}/remitos/${N1}`).set(conToken(admin)).send({ oc: null }).expect(200);
      expect(res.body.oc).toBeNull();
      const leido = await api().get(`${API}/remitos/${N1}`).set(conToken(admin)).expect(200);
      expect(leido.body.oc).toBeNull();
    });

    it('una presentación anterior a la fecha del remito responde 400', async () => {
      await api()
        .patch(`${API}/remitos/${N1}`)
        .set(conToken(admin))
        .send({ fechaPresentacion: '2026-03-01' })
        .expect(400);
    });

    it('el historial registra el alta y las modificaciones con su usuario', async () => {
      const res = await api().get(`${API}/remitos/${N1}/historial`).set(conToken(admin)).expect(200);
      const acciones = res.body.map((e: { accion: string }) => e.accion);
      expect(acciones).toEqual(expect.arrayContaining(['CREAR', 'ACTUALIZAR']));
      expect(res.body.every((e: { usuario: { nombre: string } | null }) => e.usuario?.nombre)).toBe(true);
    });

    it('guardar sin cambios no agrega movimientos al historial', async () => {
      const antes = await api().get(`${API}/remitos/${N1}/historial`).set(conToken(admin));
      await api().patch(`${API}/remitos/${N1}`).set(conToken(admin)).send({ obsRed: 'prueba' }).expect(200);
      const despues = await api().get(`${API}/remitos/${N1}/historial`).set(conToken(admin));
      expect(despues.body).toHaveLength(antes.body.length);
    });
  });

  describe('Consultas', () => {
    it('devuelve total, indicadores e ítems', async () => {
      const res = await api().get(`${API}/consultas`).set(conToken(lectura)).expect(200);
      expect(res.body.total).toBe(res.body.items.length);
      expect(res.body.kpis).toEqual(
        expect.objectContaining({ cantidad: expect.any(Number) }),
      );
    });

    it('ordena por mayor demora', async () => {
      const res = await api().get(`${API}/consultas?orden=demora`).set(conToken(admin)).expect(200);
      const demoras = res.body.items
        .map((i: { demoraDias: number | null }) => i.demoraDias)
        .filter((d: number | null): d is number => d !== null);
      expect(demoras).toEqual([...demoras].sort((a, b) => b - a));
    });

    it('un orden desconocido responde 400', async () => {
      await api().get(`${API}/consultas?orden=inventado`).set(conToken(admin)).expect(400);
    });

    it('el filtro "sin presentar" excluye los remitos presentados', async () => {
      const res = await api()
        .get(`${API}/consultas?situacion=SIN_PRESENTAR`)
        .set(conToken(admin))
        .expect(200);
      expect(res.body.items.length).toBeGreaterThan(0);
      expect(
        res.body.items.every((i: { estado: string | null }) => i.estado !== 'PRESENTADO'),
      ).toBe(true);
    });
  });

  describe('Trazabilidad ANMAT', () => {
    it('consulta movimientos INFORMADA / CONFIRMADA de las series de un remito existente', async () => {
      const numero = numeroTest(11);
      await api()
        .post(`${API}/remitos`)
        .set(conToken(admin))
        .send({
          numero,
          farmaciaId,
          afiliadoId,
          fechaRemito: '2026-10-12',
          items: [
            { medicamentoId, cantidad: 1, serieTrazabilidad: 'E2E-SERIE-001' },
          ],
        })
        .expect(201);

      const res = await api()
        .get(`${API}/remitos/${numero}/trazabilidad`)
        .set(conToken(lectura))
        .expect(200);

      expect(res.body.numeroInterno).toBe(numero);
      expect(['SIMULADO', 'ANMAT_TEST']).toContain(res.body.origen);
      expect(res.body.resumen.totalSeries).toBe(1);
      expect(res.body.series[0].serie).toBe('E2E-SERIE-001');
      expect(['INFORMADA', 'CONFIRMADA']).toContain(res.body.series[0].estadoActual);
    });

    it('responde 404 si el remito no existe', async () => {
      await api()
        .get(`${API}/remitos/R12099999999/trazabilidad`)
        .set(conToken(lectura))
        .expect(404);
    });
  });

  describe('Logística (OCA / Andreani)', () => {
    it('consulta tracking alternando operador OCA y ANDREANI', async () => {
      const numero = numeroTest(11);
      const resOca = await api()
        .get(`${API}/remitos/${numero}/logistica/tracking?operador=OCA`)
        .set(conToken(lectura))
        .expect(200);
      expect(resOca.body.operador).toBe('OCA');

      const resAnd = await api()
        .get(`${API}/remitos/${numero}/logistica/tracking?operador=ANDREANI`)
        .set(conToken(lectura))
        .expect(200);
      expect(resAnd.body.operador).toBe('ANDREANI');
    });

    it('permite crear retiro/etiqueta solo a ADMIN y rechaza a LECTURA con 403', async () => {
      const numero = numeroTest(11);
      await api()
        .post(`${API}/remitos/${numero}/logistica/retiros`)
        .set(conToken(lectura))
        .send({ operador: 'ANDREANI' })
        .expect(403);

      const res = await api()
        .post(`${API}/remitos/${numero}/logistica/retiros`)
        .set(conToken(admin))
        .send({ operador: 'ANDREANI', bultos: 2, pesoKg: 1.5 })
        .expect(201);

      expect(res.body.operador).toBe('ANDREANI');
      expect(res.body.estado).toBe('SOLICITADO');
      expect(res.body.etiquetaUrl).toBeTruthy();

      const pdfRes = await api()
        .get(`${API}/remitos/${numero}/logistica/etiqueta`)
        .set(conToken(lectura))
        .expect(200);
      expect(pdfRes.headers['content-type']).toContain('application/pdf');

      // Como aún está en estado SOLICITADO (no retirado), ADMIN puede cancelarla.
      const cancelRes = await api()
        .delete(`${API}/remitos/${numero}/logistica/retiros`)
        .set(conToken(admin))
        .expect(200);
      expect(cancelRes.body.cancelado).toBe(true);

      // Si se vuelve a crear y el tracking avanza a EN_TRANSITO/ENTREGADO, ya no permite cancelar.
      await api()
        .post(`${API}/remitos/${numero}/logistica/retiros`)
        .set(conToken(admin))
        .send({ operador: 'OCA' })
        .expect(201);
      await api()
        .get(`${API}/remitos/${numero}/logistica/tracking?operador=OCA`)
        .set(conToken(lectura))
        .expect(200);
      await api()
        .delete(`${API}/remitos/${numero}/logistica/retiros`)
        .set(conToken(admin))
        .expect(400);
    });

    it('responde 400 si el operador logístico es inválido', async () => {
      const numero = numeroTest(11);
      await api()
        .get(`${API}/remitos/${numero}/logistica/tracking?operador=INVALIDO`)
        .set(conToken(lectura))
        .expect(400);
    });
  });

  describe('IA y Agente de Retiro', () => {
    it('extrae remito, interpreta consulta y clasifica inconveniente con IA', async () => {
      const ext = await api()
        .post(`${API}/ia/extraer-remito`)
        .set(conToken(lectura))
        .send({ textoCrudo: 'R121300000777 2026-12-20 SKU-0001' })
        .expect(201);
      expect(ext.body.remitoProveedor).toBe('R121300000777');

      const cop = await api()
        .post(`${API}/ia/interpretar-consulta`)
        .set(conToken(lectura))
        .send({ pregunta: 'remitos con inconvenientes sin presentar' })
        .expect(201);
      expect(cop.body.filtros.inconvenientes).toBe('true');

      const clas = await api()
        .post(`${API}/ia/clasificar-inconveniente`)
        .set(conToken(lectura))
        .send({ detalleInconvenientes: 'Falta firma en receta' })
        .expect(201);
      expect(clas.body.categoria).toBe('RECETA_INCOMPLETA');

      const chat = await api()
        .post(`${API}/ia/chat`)
        .set(conToken(lectura))
        .send({ pregunta: 'que remitos tengo presentados?' })
        .expect(201);
      expect(chat.body.totalCoincidencias).toBeGreaterThan(0);
      expect(Array.isArray(chat.body.muestra)).toBe(true);
    });

    it('el agente contacta a la farmacia al dispensar y genera orden tras confirmar', async () => {
      const numero = numeroTest(12);
      await api()
        .post(`${API}/remitos`)
        .set(conToken(admin))
        .send({
          numero,
          farmaciaId,
          afiliadoId,
          fechaRemito: '2026-12-10',
          retiroAfiliado: '2026-12-15',
          telefono: '+5491166667777',
          items: [{ medicamentoId, cantidad: 1 }],
        })
        .expect(201);

      const contacto = await api()
        .post(`${API}/remitos/${numero}/agente-retiro/contactar`)
        .set(conToken(admin))
        .send({ canal: 'WHATSAPP', operadorLogistico: 'ANDREANI' })
        .expect(201);
      expect(contacto.body.coordinacion.estado).toBe('CONTACTADA');

      const confirmacion = await api()
        .post(`${API}/remitos/${numero}/agente-retiro/confirmar`)
        .set(conToken(admin))
        .send({ respuestaFarmacia: 'Listo para retirar' })
        .expect(201);
      expect(confirmacion.body.coordinacion.estado).toBe('ORDEN_ENVIADA');
      expect(confirmacion.body.retiro.operador).toBe('ANDREANI');
    });
  });
});
