import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { Logo } from './components/layout/logo';
import { SiteFooter } from './components/layout/site-footer';
import { createBrowserRouter, RouterProvider } from 'react-router';

// Tạm thời: khung tối thiểu. Router đầy đủ ở Task 5.
const router = createBrowserRouter([{ path: '*', element: <><Logo /><SiteFooter /></> }]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
