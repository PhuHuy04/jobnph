import { BadRequestException, INestApplication, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import express from 'express';
import { hasNonAscii } from './common/utils/text.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { PUBLIC_FOLDERS, StorageService } from './modules/storage/storage.service.js';

export const API_PREFIX = 'api/v1';

/**
 * Gom lỗi validation thành danh sách câu tiếng Việt. Ràng buộc nào chưa có message riêng
 * (câu mặc định tiếng Anh của class-validator) → "Trường "x" không hợp lệ".
 */
export function viValidationMessages(errors: ValidationError[], parent = ''): string[] {
  return errors.flatMap((e) => {
    const field = parent ? `${parent}.${e.property}` : e.property;
    const own = Object.entries(e.constraints ?? {}).map(([key, msg]) => {
      if (hasNonAscii(msg)) return msg;
      if (key === 'whitelistValidation') return `Trường "${field}" không được phép gửi lên`;
      if (key === 'isNotEmpty' || key === 'isDefined') return `Vui lòng nhập "${field}"`;
      return `Trường "${field}" không hợp lệ`;
    });
    return [...own, ...viValidationMessages(e.children ?? [], field)];
  });
}

/** Cấu hình dùng chung cho cả main.ts và test — để test chạy y hệt production. */
export function configureApp(app: INestApplication): INestApplication {
  const config = app.get(ConfigService);
  app.setGlobalPrefix(API_PREFIX);
  // Chạy sau Nginx: tin header X-Forwarded-For của 1 proxy để req.ip là IP thật của người dùng
  (app.getHttpAdapter().getInstance() as { set: (k: string, v: unknown) => void }).set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cookieParser());
  app.enableCors({ origin: config.get<string>('APP_URL'), credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => new BadRequestException(viValidationMessages(errors)),
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  // Ảnh công khai (avatar, logo, ảnh bìa) phục vụ tại /uploads/<thư mục>/...
  // CV KHÔNG nằm trong danh sách này → chỉ tải được qua API có kiểm tra quyền.
  const storage = app.get(StorageService);
  for (const folder of PUBLIC_FOLDERS) {
    app.use(`/uploads/${folder}`, express.static(storage.publicDir(folder), { fallthrough: true, maxAge: '7d' }));
  }

  const doc = new DocumentBuilder()
    .setTitle('JobNPH API')
    .setDescription('API nền tảng tuyển dụng JobNPH — dự án học tập, lấy cảm hứng từ TopCV')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, doc));
  return app;
}
