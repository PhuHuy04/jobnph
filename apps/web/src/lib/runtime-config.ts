/** Cấu hình lúc chạy do Nginx sinh ra trong /runtime-config.js (xem public/runtime-config.js). */
export type RuntimeConfig = {
  sentryDsn?: string;
  environment?: string;
  version?: string;
};

declare global {
  interface Window {
    __JOBNPH_CONFIG__?: RuntimeConfig;
  }
}

export function runtimeConfig(): RuntimeConfig {
  const cfg = typeof window === 'undefined' ? undefined : window.__JOBNPH_CONFIG__;
  return cfg && typeof cfg === 'object' ? cfg : {};
}
