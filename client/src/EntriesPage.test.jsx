import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import EntriesPage from './EntriesPage.jsx';
import { setToken } from './api.js';

let mockUser = { id: 3, name: 'Elif Kaya', role: 'specialist' };

vi.mock('./AuthContext.jsx', () => ({
  useAuth: () => ({ user: mockUser }),
}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/children/2/entries']}>
      <Routes>
        <Route path="/children/:childId/entries" element={<EntriesPage />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  mockUser = { id: 3, name: 'Elif Kaya', role: 'specialist' };
  setToken('tok');
  global.fetch = vi.fn();
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('EntriesPage', () => {
  test('specialist can add and edit own entry, seeing edited badge', async () => {
    fetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 10,
            childId: 2,
            authorId: 4,
            authorName: 'Murat Şahin',
            entryDate: '2026-12-10',
            content: 'Başka uzmanın notu',
            edited: false,
          },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          id: 11,
          childId: 2,
          authorId: 3,
          authorName: 'Elif Kaya',
          entryDate: '2026-12-12',
          content: 'Yeni gözlem',
          edited: false,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: 11,
          childId: 2,
          authorId: 3,
          authorName: 'Elif Kaya',
          entryDate: '2026-12-12',
          content: 'Düzenlenmiş gözlem',
          edited: true,
          editedAt: '2026-12-12 12:00:00',
        }),
      });

    renderPage();
    expect(await screen.findByText('Başka uzmanın notu')).toBeInTheDocument();
    // Cannot edit another specialist's entry.
    expect(screen.queryByRole('button', { name: 'Düzenle' })).not.toBeInTheDocument();

    // Empty content validation.
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not metni boş olamaz.');

    // Add entry.
    fireEvent.change(screen.getByLabelText('Gözlem notu'), { target: { value: 'Yeni gözlem' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }));
    expect(await screen.findByText('Yeni gözlem')).toBeInTheDocument();

    // Edit own entry.
    fireEvent.click(screen.getByRole('button', { name: 'Düzenle' }));
    fireEvent.change(screen.getByLabelText('Notu düzenle'), { target: { value: 'Düzenlenmiş gözlem' } });
    fireEvent.click(screen.getByRole('button', { name: 'Güncelle' }));

    expect(await screen.findByTestId('edited-badge')).toHaveTextContent('düzenlendi');
    expect(screen.getByText('Düzenlenmiş gözlem')).toBeInTheDocument();
  });

  test('parent sees entries without add form', async () => {
    mockUser = { id: 1, name: 'Ayşe Demir', role: 'parent' };
    fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => [
        {
          id: 10,
          childId: 2,
          authorId: 3,
          authorName: 'Elif Kaya',
          entryDate: '2026-12-10',
          content: 'Öğretmen notu',
          edited: true,
        },
      ],
    });

    renderPage();
    expect(await screen.findByText('Öğretmen notu')).toBeInTheDocument();
    expect(screen.queryByText('Yeni gözlem notu')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Düzenle' })).not.toBeInTheDocument();
  });
});
