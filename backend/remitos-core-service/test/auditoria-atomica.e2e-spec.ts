import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AuditoriaService } from '../src/auditoria/auditoria.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { API, conToken, crearApp, iniciarSesion, numeroTest, PREFIJO_TEST } from './helpers';

/**
 * El cambio y su registro de auditoría se guardan en UNA transacción.
 * Se simula que la auditoría falla y se comprueba que el cambio NO queda guardado.
 */
describe('Auditoría atómica (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: string;

  const EXISTENTE = numeroTest(500);
  const NUEVO = numeroTest(501);
  const limpiar = () =>
    prisma.remito.deleteMany({ where: { numero: { startsWith: PREFIJO_TEST } } });

  beforeAll(async () => {
    app = await crearApp(
      (b) =>
        b.overrideProvider(AuditoriaService).useValue({
          registrar: jest.fn().mockRejectedValue(new Error('fallo simulado de auditoría')),
          historialDeRemito: jest.fn().mockResolvedValue([]),
        }),
      true, // sin logs: el error de este test es esperado
    );
    prisma = app.get(PrismaService);
    await limpiar();
    admin = await iniciarSesion(app, 'admin@demo.com');
    await prisma.remito.create({ data: { numero: EXISTENTE, oc: 'ORIGINAL' } });
  });

  afterAll(async () => {
    await limpiar();
    await app.close();
  });

  it('si falla la auditoría, el remito nuevo no se crea', async () => {
    await request(app.getHttpServer())
      .post(`${API}/remitos`)
      .set(conToken(admin))
      .send({ numero: NUEVO, fechaRemito: '2026-03-02' })
      .expect(500);

    expect(await prisma.remito.findUnique({ where: { numero: NUEVO } })).toBeNull();
  });

  it('si falla la auditoría, la modificación no se guarda', async () => {
    await request(app.getHttpServer())
      .patch(`${API}/remitos/${EXISTENTE}`)
      .set(conToken(admin))
      .send({ oc: 'MODIFICADO' })
      .expect(500);

    const remito = await prisma.remito.findUnique({ where: { numero: EXISTENTE } });
    expect(remito?.oc).toBe('ORIGINAL');
  });
});
