import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from './api.js';
import { useAuth } from './AuthContext.jsx';
import { fullDate } from './dates.js';

const NO_ACCESS = 'Bu çocuğa erişim izniniz yok.';
const CONTENT_MAX_LENGTH = 5000;

const errorStyle = { color: '#b3261e' };
const primaryButtonStyle = { padding: '8px 14px', color: '#ffffff', background: '#3b6ea5', border: 'none', borderRadius: 4, fontWeight: 'bold' };
const formStyle = { padding: 16, background: '#f2f2f2', border: '1px solid #999999', borderRadius: 6, marginBottom: 16 };
const fieldStyle = { display: 'block', width: '100%', boxSizing: 'border-box', padding: 8, marginTop: 4 };
const entryStyle = {
  padding: 12,
  marginBottom: 8,
  background: '#ffffff',
  border: '1px solid #999999',
  borderRadius: 6,
};
const editedBadgeStyle = {
  display: 'inline-block',
  marginLeft: 8,
  padding: '2px 6px',
  fontSize: 11,
  background: '#f2f2f2',
  border: '1px solid #999999',
  borderRadius: 4,
};

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function byNewest(a, b) {
  return b.entryDate.localeCompare(a.entryDate) || b.id - a.id;
}

export default function EntriesPage() {
  const { user } = useAuth();
  const { childId } = useParams();
  const [answer, setAnswer] = useState(null);
  const [entryDate, setEntryDate] = useState(todayIso);
  const [content, setContent] = useState('');
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [editError, setEditError] = useState(null);
  const [editSaving, setEditSaving] = useState(false);

  useEffect(() => {
    let latest = true;
    api(`/api/children/${childId}/entries`)
      .then((entries) => latest && setAnswer({ childId, entries }))
      .catch((err) => latest && setAnswer({ childId, error: err.status === 403 ? NO_ACCESS : 'Notlar yüklenemedi.' }));
    return () => {
      latest = false;
    };
  }, [childId]);

  const loaded = answer?.childId === childId ? answer : null;

  async function handleAdd(event) {
    event.preventDefault();
    setNotice(null);
    if (!entryDate) {
      setFormError('Tarih boş olamaz.');
      return;
    }
    if (content.trim() === '') {
      setFormError('Not metni boş olamaz.');
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      const created = await api(`/api/children/${childId}/entries`, {
        method: 'POST',
        body: { entryDate, content },
      });
      setContent('');
      setNotice('Gözlem notu kaydedildi.');
      setAnswer((current) =>
        current?.childId === childId && current.entries
          ? { ...current, entries: [created, ...current.entries].sort(byNewest) }
          : current
      );
    } catch (err) {
      if (err.status === 400) {
        setFormError('Not kaydedilemedi. Lütfen tarih ve metni kontrol edin.');
      } else if (err.status === 403) {
        setFormError(NO_ACCESS);
      } else {
        setFormError('Not kaydedilemedi. Lütfen tekrar deneyin.');
      }
    }
    setSaving(false);
  }

  function startEdit(entry) {
    setEditingId(entry.id);
    setEditContent(entry.content);
    setEditError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditContent('');
    setEditError(null);
  }

  async function handleSaveEdit(entryId) {
    if (editContent.trim() === '') {
      setEditError('Not metni boş olamaz.');
      return;
    }
    setEditError(null);
    setEditSaving(true);
    try {
      const updated = await api(`/api/entries/${entryId}`, {
        method: 'PATCH',
        body: { content: editContent },
      });
      setAnswer((current) =>
        current?.childId === childId && current.entries
          ? { ...current, entries: current.entries.map((item) => (item.id === entryId ? updated : item)) }
          : current
      );
      setEditingId(null);
      setEditContent('');
      setNotice('Gözlem notu güncellendi.');
    } catch (err) {
      setEditError(err.status === 403 ? 'Yalnızca kendi yazdığınız notları düzenleyebilirsiniz.' : 'Not güncellenemedi.');
    }
    setEditSaving(false);
  }

  return (
    <>
      {user?.role === 'specialist' && (
        <form noValidate onSubmit={handleAdd} style={formStyle}>
          <h2 style={{ marginTop: 0, fontSize: 16 }}>Yeni gözlem notu</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
            <label style={{ maxWidth: 200 }}>
              Tarih
              <input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} style={fieldStyle} />
            </label>
            <label>
              Gözlem notu
              <textarea
                rows={3}
                maxLength={CONTENT_MAX_LENGTH}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                style={fieldStyle}
              />
            </label>
          </div>
          {formError && (
            <p role="alert" style={errorStyle}>
              {formError}
            </p>
          )}
          <div style={{ marginTop: 12 }}>
            <button type="submit" disabled={saving} style={primaryButtonStyle}>
              Kaydet
            </button>
          </div>
        </form>
      )}

      {notice && <p role="status">{notice}</p>}

      <h2 style={{ fontSize: 16 }}>Uzman gözlem notları</h2>
      {!loaded && <p>Notlar yükleniyor…</p>}
      {loaded?.error && (
        <p role="alert" style={errorStyle}>
          {loaded.error}
        </p>
      )}
      {loaded?.entries && loaded.entries.length === 0 && <p>Henüz gözlem notu eklenmedi.</p>}
      {loaded?.entries && loaded.entries.length > 0 && (
        <ul style={{ padding: 0, listStyle: 'none' }}>
          {loaded.entries.map((entry) => (
            <li key={entry.id} data-testid="entry" style={entryStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div style={{ fontSize: 13 }}>
                  <strong>{entry.authorName}</strong> · {fullDate(entry.entryDate)}
                  {entry.edited && (
                    <span data-testid="edited-badge" style={editedBadgeStyle}>
                      düzenlendi
                    </span>
                  )}
                </div>
                {user?.role === 'specialist' && entry.authorId === user.id && editingId !== entry.id && (
                  <button type="button" onClick={() => startEdit(entry)}>
                    Düzenle
                  </button>
                )}
              </div>

              {editingId === entry.id ? (
                <div>
                  <textarea
                    rows={3}
                    aria-label="Notu düzenle"
                    maxLength={CONTENT_MAX_LENGTH}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    style={fieldStyle}
                  />
                  {editError && (
                    <p role="alert" style={errorStyle}>
                      {editError}
                    </p>
                  )}
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button type="button" disabled={editSaving} onClick={() => handleSaveEdit(entry.id)} style={primaryButtonStyle}>
                      Güncelle
                    </button>
                    <button type="button" onClick={cancelEdit}>
                      Vazgeç
                    </button>
                  </div>
                </div>
              ) : (
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{entry.content}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
