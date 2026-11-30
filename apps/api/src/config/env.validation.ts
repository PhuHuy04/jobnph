import Joi from 'joi';

const isProd = { is: 'production' } as const;

/**
 * Kiểm tra biến môi trường ngay khi khởi động — thiếu/sai là dừng app luôn.
 * Ở production kiểm chặt hơn: không cho chạy với giá trị mặc định dành cho máy dev
 * (mật khẩu admin mặc định, secret ngắn, SMTP localhost, APP_URL không https).
 */
export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().default(3000),
  DATABASE_URL: Joi.string().uri({ scheme: ['postgres', 'postgresql'] }).required(),
  JWT_ACCESS_SECRET: Joi.string()
    .min(16)
    .required()
    .when('NODE_ENV', {
      ...isProd,
      then: Joi.string().min(32).messages({ 'string.min': 'JWT_ACCESS_SECRET ở production phải dài ít nhất 32 ký tự' }),
    }),
  JWT_REFRESH_SECRET: Joi.string()
    .min(16)
    .required()
    .when('NODE_ENV', {
      ...isProd,
      then: Joi.string()
        .min(32)
        .invalid(Joi.ref('JWT_ACCESS_SECRET'))
        .messages({
          'string.min': 'JWT_REFRESH_SECRET ở production phải dài ít nhất 32 ký tự',
          'any.invalid': 'JWT_REFRESH_SECRET phải khác JWT_ACCESS_SECRET',
        }),
    }),
  APP_URL: Joi.string()
    .uri()
    .default('http://localhost:5173')
    .when('NODE_ENV', {
      ...isProd,
      then: Joi.string()
        .uri({ scheme: ['https'] })
        .required()
        .messages({ 'string.uriCustomScheme': 'APP_URL ở production phải bắt đầu bằng https://' }),
    }),
  UPLOAD_DIR: Joi.string().default('./data/uploads'),
  SMTP_HOST: Joi.string()
    .default('localhost')
    .when('NODE_ENV', {
      ...isProd,
      then: Joi.string()
        .required()
        .invalid('localhost', '127.0.0.1')
        .messages({
          'any.required': 'SMTP_HOST ở production phải được khai báo',
          'any.invalid': 'SMTP_HOST ở production phải là máy chủ mail thật (không phải localhost)',
        }),
    }),
  SMTP_PORT: Joi.number().default(1025),
  SMTP_USER: Joi.string().allow('').optional(),
  SMTP_PASS: Joi.string().allow('').optional(),
  MAIL_FROM: Joi.string().default('JobNPH <no-reply@jobnph.local>'),
  DEMO_LOCK: Joi.boolean().default(false),
  // Staging: tắt hẳn việc gửi email (không gửi email thật từ môi trường thử).
  MAIL_DISABLED: Joi.boolean().default(false),
  // Theo dõi lỗi (tùy chọn). Để trống = tắt.
  SENTRY_DSN: Joi.string().uri({ scheme: ['https'] }).allow('').optional(),
  SENTRY_ENVIRONMENT: Joi.string().allow('').optional(),
  // Giới hạn request mỗi IP mỗi phút (toàn API / riêng upload) — xem common/throttle.
  THROTTLE_LIMIT: Joi.number().integer().min(1).default(600),
  THROTTLE_UPLOAD_LIMIT: Joi.number().integer().min(1).default(30),
  // Pool kết nối Postgres và hạn thời gian mỗi truy vấn — xem config/typeorm.config.ts.
  DB_POOL_MAX: Joi.number().integer().min(2).max(50).default(10),
  DB_STATEMENT_TIMEOUT_MS: Joi.number().integer().min(1000).default(20_000),
  // Mã commit của image đang chạy — deploy.sh ghi vào .env.
  APP_VERSION: Joi.string().allow('').optional(),
  ADMIN_EMAIL: Joi.string().email({ tlds: { allow: false } }).default('admin@jobnph.local'),
  ADMIN_PASSWORD: Joi.string()
    .min(8)
    .default('Admin@123')
    .when('NODE_ENV', {
      ...isProd,
      then: Joi.string()
        .min(12)
        .required()
        .invalid('Admin@123')
        .messages({
          'string.min': 'ADMIN_PASSWORD ở production phải dài ít nhất 12 ký tự',
          'any.required': 'ADMIN_PASSWORD ở production phải được khai báo',
          'any.invalid': 'ADMIN_PASSWORD ở production phải khác mật khẩu mặc định',
        }),
    }),
});
