import { INestApplication, ValidationPipe } from '@nestjs/common';

/**
 * Configuración común de la API. La usan main.ts (la app real) y los tests
 * e2e, para que las pruebas corran con las MISMAS reglas que producción.
 */
export function configurarApp(app: INestApplication): void {
  app.setGlobalPrefix('remitos-back');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // descarta campos no declarados en el DTO
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
