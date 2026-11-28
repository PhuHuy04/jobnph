import 'reflect-metadata';
import './pg-types.js';
import { DataSource } from 'typeorm';
import { migrations } from '../database/migrations/index.js';

/** DataSource độc lập (không cần Nest) — dùng cho lệnh migration và seed. */
export function createDataSource(url = process.env.DATABASE_URL): DataSource {
  if (!url) throw new Error('Thiếu biến môi trường DATABASE_URL');
  return new DataSource({ type: 'postgres', url, migrations, entities: [], logging: ['error'] });
}
