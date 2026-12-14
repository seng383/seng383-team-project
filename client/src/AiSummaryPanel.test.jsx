import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import AiSummaryPanel from './AiSummaryPanel.jsx';
import { setToken } from './api.js';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/children/2/summary']}>
      <Routes>
        <Route path="/children/:childId/summary" element={<AiSummaryPanel />} />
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

describe('AiSummaryPanel', () => {
  test('generates summary, shows AI label, disclaimer, sources, and saves feedback', async () => {
    fetch
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ summary: null }) })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          empty: false,
          summary: {
            id: 5,
            childId: 2,
            weekStart: '2026-12-07',
            readerRole: 'parent',
            summaryText: 'Haftalık örnek özet.',
            label: 'Yapay zekâ tarafından oluşturuldu',
            disclaimer: 'Bu bir yapay zekâ önerisidir; karar size aittir.',
            sources: [{ type: 'event', id: 1, label: 'Etkinlik: Yüzme (2026-12-09)', path: '/children/2/schedule' }],
            feedback: null,
          },
        }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ summaryId: 5, value: 'helpful' }) });

    renderPage();
    expect(await screen.findByText(/henüz özet oluşturulmadı/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Haftalık özet oluştur' }));
    expect(await screen.findByTestId('ai-text')).toHaveTextContent('Haftalık örnek özet.');
    expect(screen.getByTestId('ai-label')).toHaveTextContent('Yapay zekâ tarafından oluşturuldu');
    expect(screen.getByTestId('ai-disclaimer')).toHaveTextContent('Bu bir yapay zekâ önerisidir; karar size aittir.');
    expect(screen.getByRole('link', { name: 'Etkinlik: Yüzme (2026-12-09)' })).toHaveAttribute('href', '/children/2/schedule');

    const helpfulBtn = screen.getByRole('button', { name: 'Faydalı' });
    fireEvent.click(helpfulBtn);
    expect(await screen.findByRole('button', { name: 'Faydalı', pressed: true })).toBeInTheDocument();
  });

  // The answer for the week shown before must not take the place of the week on the screen.
  test('drops a late summary when the reader has moved to another week', async () => {
    let answerPost;
    fetch
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ summary: null }) })
      .mockReturnValueOnce(new Promise((resolve) => { answerPost = resolve; }))
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ summary: null }) });

    renderPage();
    await screen.findByText(/henüz özet oluşturulmadı/i);
    fireEvent.click(screen.getByRole('button', { name: 'Haftalık özet oluştur' }));
    fireEvent.click(screen.getByRole('button', { name: 'Önceki hafta' }));
    await screen.findByText(/henüz özet oluşturulmadı/i);
    answerPost({ ok: true, status: 201, json: async () => ({ empty: true, message: 'Geç gelen cevap', summary: null }) });

    expect(await screen.findByRole('button', { name: 'Haftalık özet oluştur' })).toBeEnabled();
    expect(screen.getByText(/henüz özet oluşturulmadı/i)).toBeInTheDocument();
    expect(screen.queryByText('Geç gelen cevap')).toBeNull();
  });

  test('shows empty message when week has no records and shows error on 502', async () => {
    fetch
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ summary: null }) })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ empty: true, message: 'Bu hafta özetlenecek kayıt bulunmuyor.', summary: null }),
      })
      .mockResolvedValueOnce({ ok: false, status: 502 });

    renderPage();
    await screen.findByText(/henüz özet oluşturulmadı/i);

    fireEvent.click(screen.getByRole('button', { name: 'Haftalık özet oluştur' }));
    expect(await screen.findByTestId('summary-empty')).toHaveTextContent('Bu hafta özetlenecek kayıt bulunmuyor.');

    fireEvent.click(screen.getByRole('button', { name: 'Haftalık özet oluştur' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Yapay zekâ özeti şu anda oluşturulamadı/);
  });
});
