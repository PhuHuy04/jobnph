import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { AuthBootstrap } from './app/auth-bootstrap';
import { Providers } from './app/providers';
import { router } from './app/router';
import { initErrorTracking } from './lib/error-tracking';
import { RealtimeProvider } from './realtime/realtime-provider';
import './index.css';

// Không chờ: theo dõi lỗi tải song song, không làm chậm lần hiển thị đầu tiên.
void initErrorTracking();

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
