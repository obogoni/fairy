import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { ApiError } from './common/api.js';
import { AgendaPage } from './features/agenda/agenda-page.js';
import { BookingPage } from './features/appointment/booking-page.js';
import { EditPage } from './features/appointment/edit-page.js';
import { signedOut } from './features/tenant/api.js';
import { AjustesPage } from './features/tenant/ajustes-page.js';
import { EntrarPage } from './features/tenant/entrar-page.js';
import { RefusalPage } from './features/tenant/refusal-page.js';
import { SignedIn } from './features/tenant/signed-in.js';
import { HasWorkplace } from './features/workplace/has-workplace.js';
import { PrimeiroUsoPage } from './features/workplace/primeiro-uso-page.js';
import './styles.css';

/** Any API call answering 401 means the session ended: show Entrar (SignedIn reacts to it). */
function onApiError(error: unknown): void {
  if (error instanceof ApiError && error.status === 401) {
    signedOut(queryClient);
  }
}

// Server state lives in memory only: no persister, no browser storage for API data (D4).
const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onApiError }),
  mutationCache: new MutationCache({ onError: onApiError }),
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

const router = createBrowserRouter([
  { path: '/entrar', element: <EntrarPage /> },
  { path: '/acesso-recusado', element: <RefusalPage /> },
  {
    element: <SignedIn />,
    children: [
      { path: '/primeiro-uso', element: <PrimeiroUsoPage /> },
      {
        element: <HasWorkplace />,
        children: [
          { path: '/ajustes', element: <AjustesPage /> },
          { path: '/agendar', element: <BookingPage /> },
          { path: '/consulta/:id/editar', element: <EditPage /> },
        ],
      },
      // The agenda reads the workplaces itself, so a failed read shows its own failure screen.
      { path: '/semana', element: <AgendaPage /> },
      { path: '/consulta/:id', element: <AgendaPage /> },
      { path: '/cancelados', element: <AgendaPage /> },
      // Hoje, at `/` and at any path that is no route.
      { path: '*', element: <AgendaPage /> },
    ],
  },
]);

const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing #root element');
}

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
