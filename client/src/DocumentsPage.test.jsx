import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import DocumentsPage from './DocumentsPage.jsx';
import { setToken } from './api.js';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/children/2/documents']}>
      <Routes>
        <Route path="/children/:childId/documents" element={<DocumentsPage />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  setToken('tok');
  global.fetch = vi.fn();
  URL.createObjectURL = vi.fn(() => 'blob:mock-url');
  window.open = vi.fn();
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('DocumentsPage', () => {
  test('lists documents and uploads a valid PDF', async () => {
    fetch
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [] })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          id: 1,
          childId: 2,
          originalName: 'rapor.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 100,
          uploadedByName: 'Ayşe Demir',
          uploadedAt: '2026-12-12 10:00:00',
        }),
      });

    renderPage();
    expect(await screen.findByText('Henüz belge yüklenmedi.')).toBeInTheDocument();

    const file = new File(['%PDF-1.4'], 'rapor.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText(/Dosya/i), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Yükle' }));

    expect(await screen.findByText('Belge yüklendi: rapor.pdf')).toBeInTheDocument();
    expect(screen.getByText('rapor.pdf')).toBeInTheDocument();
  });

  test('rejects invalid file type without calling API', async () => {
    fetch.mockResolvedValueOnce({ ok: true, status: 200, json: async () => [] });
    renderPage();
    await screen.findByText('Henüz belge yüklenmedi.');

    const badFile = new File(['hello'], 'not.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByLabelText(/Dosya/i), { target: { files: [badFile] } });
    fireEvent.click(screen.getByRole('button', { name: 'Yükle' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Yalnızca PDF, JPEG veya PNG/);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('views and downloads a document using authenticated blob fetch', async () => {
    fetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 7,
            childId: 2,
            originalName: 'rapor.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 100,
            uploadedByName: 'Ayşe Demir',
            uploadedAt: '2026-12-12 10:00:00',
          },
        ],
      })
      .mockResolvedValueOnce({ ok: true, status: 200, blob: async () => new Blob(['pdf']) })
      .mockResolvedValueOnce({ ok: true, status: 200, blob: async () => new Blob(['pdf']) });

    renderPage();
    expect(await screen.findByText('rapor.pdf')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Görüntüle' }));
    await waitFor(() => expect(window.open).toHaveBeenCalledWith('blob:mock-url', '_blank', 'noopener,noreferrer'));

    fireEvent.click(screen.getByRole('button', { name: 'İndir' }));
    await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/documents/7/file?download=1', expect.any(Object)));
  });
});
