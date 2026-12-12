import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import StatisticsPage from './StatisticsPage.jsx';
import { setToken } from './api.js';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/children/2/statistics']}>
      <Routes>
        <Route path="/children/:childId/statistics" element={<StatisticsPage />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  setToken('tok');
  global.fetch = vi.fn();
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('StatisticsPage', () => {
  test('shows no-tasks message instead of 0% for an empty week', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ week: '2026-12-07', total: 0, completed: 0, rate: null, empty: true, byArea: [] }),
    });

    renderPage();
    expect(await screen.findByTestId('stats-empty')).toHaveTextContent('Bu hafta için görev bulunmuyor.');
    expect(screen.queryByText('%0')).not.toBeInTheDocument();
  });

  test('renders total rate and per-area rates and switches weeks', async () => {
    fetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          week: '2026-12-07',
          total: 3,
          completed: 2,
          rate: 67,
          empty: false,
          byArea: [
            { area: 'language', total: 2, completed: 1, rate: 50 },
            { area: 'cognitive', total: 1, completed: 1, rate: 100 },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ week: '2026-11-30', total: 0, completed: 0, rate: null, empty: true, byArea: [] }),
      });

    renderPage();
    expect(await screen.findByTestId('stats-total')).toHaveTextContent('%67');
    expect(screen.getByTestId('stats-area-language')).toHaveTextContent('%50 (1/2)');
    expect(screen.getByTestId('stats-area-cognitive')).toHaveTextContent('%100 (1/1)');

    fireEvent.click(screen.getByRole('button', { name: 'Önceki hafta' }));
    expect(await screen.findByTestId('stats-empty')).toBeInTheDocument();
  });
});
