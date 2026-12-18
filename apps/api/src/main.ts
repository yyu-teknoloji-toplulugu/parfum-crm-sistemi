import 'reflect-metadata';
import fastifyCookie from '@fastify/cookie';
import fastifyHelmet from '@fastify/helmet';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { REFRESH_COOKIE_NAME } from './auth/auth.constants';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import type { AppEnv } from './config/env.validation';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    // trustProxy yalnızca güvenilir bir reverse proxy (nginx vb.) arkasında true olmalı;
    // aksi halde istemci X-Forwarded-For ile IP'sini taklit edip hız sınırını aşabilir.
    // (.env, AppModule import edilirken process.env'e yüklenir.)
    new FastifyAdapter({ logger: false, trustProxy: process.env.TRUST_PROXY === 'true' }),
  );

  const config = app.get<ConfigService<AppEnv, true>>(ConfigService);
  const isProduction = config.get('NODE_ENV', { infer: true }) === 'production';

  type FastifyPlugin = Parameters<NestFastifyApplication['register']>[0];
  await app.register(
    fastifyHelmet as unknown as FastifyPlugin,
    isProduction
      ? {}
      : {
          contentSecurityPolicy: {
            directives: {
              defaultSrc: ["'self'"],
              baseUri: ["'self'"],
              fontSrc: ["'self'", 'https:', 'data:'],
              formAction: ["'self'"],
              frameAncestors: ["'self'"],
              imgSrc: ["'self'", 'data:', 'validator.swagger.io'],
              objectSrc: ["'none'"],
              scriptSrc: ["'self'", "'unsafe-inline'"],
              scriptSrcAttr: ["'unsafe-inline'"],
              styleSrc: ["'self'", 'https:', "'unsafe-inline'"],
              upgradeInsecureRequests: null,
            },
          },
        },
  );
  await app.register(fastifyCookie as unknown as FastifyPlugin);

  // CORS whitelist: yalnızca CORS_ORIGIN içindeki origin'lere izin verilir (joker kabul edilmez).
  const allowedOrigins = new Set(config.get('CORS_ORIGIN', { infer: true }));
  app.enableCors({
    origin: (origin, callback) => {
      // Origin başlığı olmayan istekler (curl, sunucu-sunucu) tarayıcı CORS kapsamında değildir.
      callback(null, !origin || allowedOrigins.has(origin));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  });

  app.setGlobalPrefix('api');
  app.useGlobalFilters(new GlobalHttpExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      transform: true,
      stopAtFirstError: true,
      // Hata yanıtında gönderilen değerler (parola dahil) geri yansıtılmaz.
      validationError: { target: false, value: false },
    }),
  );

  if (isProduction && !config.get('COOKIE_SECURE', { infer: true })) {
    logger.warn('Üretimde COOKIE_SECURE=true olmalı; refresh cookie "Secure" işaretlenmiyor!');
  }

  if (!isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('D&P Perfumum CRM API')
      .setDescription(
        'D&P Perfumum Mağaza Kasa Hızlı Müşteri Arama (CRM), 204 Ürünlü Parfüm Kataloğu ' +
          've Geçmiş Sipariş Sorgulama OpenAPI 3.0 Sözleşmesi',
      )
      .setVersion('0.2.0')
      .addBearerAuth()
      .addCookieAuth(REFRESH_COOKIE_NAME)
      .addTag('Auth', 'Personel kimlik doğrulama, JWT yenileme ve oturum yönetimi')
      .addTag('Customers', 'KVKK uyumlu müşteri kartları, kasa hızlı arama ve son sipariş özeti')
      .addTag('Products', '204 ürünlü D&P parfüm kataloğu (U- kodları) ve 50/55/100cc varyant yönetimi')
      .addTag('Orders', 'Atomik sipariş kaydı, eksik ürün teslimi, müşteri zaman çizelgesi ve çoklu filtreli arama')
      .addTag('Health', 'API servis sağlık kontrolü')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      jsonDocumentUrl: 'api/docs-json',
    });
  }

  const host = process.env.API_HOST ?? '0.0.0.0';
  const port = Number(process.env.API_PORT ?? '4000');

  await app.listen(port, host);
  logger.log(`API service listening on http://${host}:${port}/api`);
}

void bootstrap();
