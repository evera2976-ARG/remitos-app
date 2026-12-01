import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('remitos-back');
  app.enableCors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:5301' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // descarta campos no declarados en el DTO
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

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
