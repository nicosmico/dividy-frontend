import { render } from '@testing-library/react';
import {
  MemoryRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';

import { track } from '@/lib/analytics';
import { PageviewTracker } from './PageviewTracker';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

afterEach(() => {
  vi.mocked(track).mockReset();
});

function GoTo({ to }: { to: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    const timer = setTimeout(() => navigate(to), 20);
    return () => clearTimeout(timer);
  }, [navigate, to]);
  return null;
}

describe('PageviewTracker', () => {
  it('cuenta una vista al entrar y otra por cada cambio de ruta', async () => {
    render(
      <MemoryRouter initialEntries={['/groups/abc/expenses']}>
        <PageviewTracker />
        <GoTo to='/preguntas' />
      </MemoryRouter>
    );
    await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(2));
    expect(track).toHaveBeenCalledWith('$pageview');
  });

  it('un cambio de query o de hash no es una vista nueva', async () => {
    render(
      <MemoryRouter initialEntries={['/shared/expenses#v3.A']}>
        <PageviewTracker />
        <GoTo to='/shared/expenses?f=ana#v3.B' />
      </MemoryRouter>
    );
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(track).toHaveBeenCalledTimes(1);
  });

  it('una redirección cuenta una sola vista, la de destino', async () => {
    render(
      <MemoryRouter initialEntries={['/groups/abc']}>
        <PageviewTracker />
        <Routes>
          <Route
            path='groups/:id'
            element={<Navigate to='expenses' replace />}
          />
          <Route path='groups/:id/expenses' element={null} />
        </Routes>
      </MemoryRouter>
    );
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(track).toHaveBeenCalledTimes(1);
  });
});
