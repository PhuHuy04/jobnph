// Nạp TRƯỚC mọi module khác (dòng import đầu tiên của main.ts): bật theo dõi lỗi nếu có SENTRY_DSN.
import { initErrorTracking } from './common/observability/sentry.js';

await initErrorTracking();
