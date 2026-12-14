import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConsoleLogger, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import type { Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { config } from './config.js';
import { HttpMetricsInterceptor } from './http-metrics.interceptor.js';
import { HttpLoggingInterceptor } from './logging/http-logging.interceptor.js';
import { register } from './metrics.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // JSON in prod so Fluent Bit parses every line, Nest's own included.
    logger: new ConsoleLogger({ json: process.env.NODE_ENV === 'production' }),
  });

  // One hop: the ALB. Lets req.ip and req.protocol reflect the client.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.useBodyParser('json', { limit: '100kb' });
  app.use(helmet());
  app.enableCors({ origin: config.corsOrigins });

  app.useGlobalPipes(
    new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }),
  );
  app.setGlobalPrefix('api');
  app.useGlobalInterceptors(new HttpMetricsInterceptor(), new HttpLoggingInterceptor());

  // SIGTERM -> stop accepting, finish in-flight requests, close the DB pool.
  app.enableShutdownHooks();

  // Off in prod: the full API map is reconnaissance for an attacker.
  if (config.swaggerEnabled) {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('Inventory API').setVersion(process.env.APP_VERSION ?? 'dev').build(),
    );
    SwaggerModule.setup('api/docs', app, doc);
  }

  // Outside the /api prefix, so the Ingress never routes it publicly.
  app.getHttpAdapter().getInstance().get('/metrics', async (_req: Request, res: Response) => {
    res.setHeader('Content-Type', register.contentType);
    res.send(await register.metrics());
  });

  await app.listen(config.port);
}

void bootstrap();
