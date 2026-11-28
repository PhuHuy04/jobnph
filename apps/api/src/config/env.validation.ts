import Joi from 'joi';

/** Kiểm tra biến môi trường ngay khi khởi động — thiếu/sai là dừng app luôn. */
export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().default(3000),
  DATABASE_URL: Joi.string().uri({ scheme: ['postgres', 'postgresql'] }).required(),
  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  JWT_REFRESH_SECRET: Joi.string().min(16).required(),
  APP_URL: Joi.string().uri().default('http://localhost:5173'),
  UPLOAD_DIR: Joi.string().default('./data/uploads'),
  SMTP_HOST: Joi.string().default('localhost'),
  SMTP_PORT: Joi.number().default(1025),
  SMTP_USER: Joi.string().allow('').optional(),
  SMTP_PASS: Joi.string().allow('').optional(),
  MAIL_FROM: Joi.string().default('JobNPH <no-reply@jobnph.local>'),
  ADMIN_EMAIL: Joi.string().email({ tlds: { allow: false } }).default('admin@jobnph.local'),
  ADMIN_PASSWORD: Joi.string().min(8).default('Admin@123'),
});
