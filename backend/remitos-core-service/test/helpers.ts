import { INestApplication } from '@nestjs/common';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/app.setup';

export const API = '/remitos-back';

/**
 * Los tests crean remitos con números R1209199xxxxx (el seed usa R1209100000xx)
 * y los borran al terminar: nunca tocan los datos de demostración.
 */
export const PREFIJO_TEST = 'R1209199';
export const numeroTest = (n: number) => `${PREFIJO_TEST}${String(n).padStart(5, '0')}`;

/** Levanta la app completa (mismos módulos, prefijo y validaciones que la real). */
export async function crearApp(
  personalizar?: (builder: TestingModuleBuilder) => TestingModuleBuilder,
  silenciosa = false,
): Promise<INestApplication> {
  let builder = Test.createTestingModule({ imports: [AppModule] });
  if (personalizar) builder = personalizar(builder);
  const modulo = await builder.compile();
  const app = modulo.createNestApplication();
  configurarApp(app);
  if (silenciosa) app.useLogger(false);
  await app.init();
  return app;
}

/** Inicia sesión con un usuario de demo y devuelve su token JWT. */
export async function iniciarSesion(
  app: INestApplication,
  email: string,
  password = 'Demo1234!',
): Promise<string> {
  const res = await request(app.getHttpServer())
    .post(`${API}/auth/login`)
    .send({ email, password })
    .expect(200);
  return res.body.token as string;
}

export const conToken = (token: string) => ({ Authorization: `Bearer ${token}` });
