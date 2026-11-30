import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { AuthBootstrap } from './app/auth-bootstrap';
import { Providers } from './app/providers';
import { router } from './app/router';
import { reloadForNewVersion } from './lib/chunk-error';
import { initErrorTracking } from './lib/error-tracking';
import { RealtimeProvider } from './realtime/realtime-provider';
import './index.css';

// Không chờ: theo dõi lỗi tải song song, không làm chậm lần hiển thị đầu tiên.
void initErrorTracking();

// Tab mở từ trước một lần deploy xin file JS/CSS cũ không còn → tải lại để lấy bản mới (khi có mạng).
window.addEventListener('vite:preloadError', (event) => {
  if (navigator.onLine && reloadForNewVersion()) event.preventDefault();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <AuthBootstrap>
        <RealtimeProvider>
          <RouterProvider router={router} />
        </RealtimeProvider>
      </AuthBootstrap>
    </Providers>
  </StrictMode>,
);
