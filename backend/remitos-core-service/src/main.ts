import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configurarApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  configurarApp(app);
  app.enableCors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:5301' });

  const config = new DocumentBuilder()
    .setTitle('Remitos Core API')
    .setDescription('Gestión de remitos: alta, actualización, consultas y KPIs')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('remitos-back/api', app, SwaggerModule.createDocument(app, config));

  const port = Number(process.env.PORT ?? 5002);
  await app.listen(port);
  Logger.log(`API:     http://localhost:${port}/remitos-back`, 'Bootstrap');
  Logger.log(`Swagger: http://localhost:${port}/remitos-back/api`, 'Bootstrap');
}
bootstrap();
