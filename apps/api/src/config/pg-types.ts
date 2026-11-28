import pg from 'pg';

/**
 * Mặc định node-pg đổi cột `date` thành đối tượng Date ở 00:00 GIỜ MÁY CHỦ → dễ lệch 1 ngày
 * khi đổi múi giờ. JobNPH giữ nguyên chuỗi 'YYYY-MM-DD' cho kiểu date (OID 1082).
 */
pg.types.setTypeParser(1082, (v: string) => v);
