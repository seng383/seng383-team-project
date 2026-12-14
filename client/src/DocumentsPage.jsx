import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, apiBlob } from './api.js';
import { fullDate, isoDateOf } from './dates.js';

const NO_ACCESS = 'Bu çocuğa erişim izniniz yok.';
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
};

const errorStyle = { color: '#b3261e' };
const primaryButtonStyle = { padding: '8px 14px', color: '#ffffff', background: '#3b6ea5', border: 'none', borderRadius: 4, fontWeight: 'bold' };
const formStyle = { padding: 16, background: '#f2f2f2', border: '1px solid #999999', borderRadius: 6, marginBottom: 16 };
const itemStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  padding: 12,
  marginBottom: 8,
  background: '#ffffff',
  border: '1px solid #999999',
  borderRadius: 6,
};

// The API sends UTC as 'YYYY-MM-DD HH:MM:SS'; the list shows the local day, like the rest of the pages.
function formatUploadDate(value) {
  return fullDate(isoDateOf(new Date(`${value.replace(' ', 'T')}Z`)));
}

function validateFile(file) {
  if (!file) {
    return 'Lütfen yüklenecek bir dosya seçin.';
  }
  if (!ALLOWED_TYPES[file.type]) {
    return 'Yalnızca PDF, JPEG veya PNG dosyaları yüklenebilir.';
  }
  if (file.size > MAX_FILE_SIZE) {
    return 'Dosya boyutu en fazla 10 MB olabilir.';
  }
  return null;
}

export default function DocumentsPage() {
  const { childId } = useParams();
  const [answer, setAnswer] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let latest = true;
    api(`/api/children/${childId}/documents`)
      .then((documents) => latest && setAnswer({ childId, documents }))
      .catch((err) => latest && setAnswer({ childId, error: err.status === 403 ? NO_ACCESS : 'Belgeler yüklenemedi.' }));
    return () => {
      latest = false;
    };
  }, [childId]);

  const loaded = answer?.childId === childId ? answer : null;

  async function handleUpload(event) {
    event.preventDefault();
    const problem = validateFile(selectedFile);
    setUploadError(problem);
    setNotice(null);
    if (problem) {
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const doc = await api(`/api/children/${childId}/documents`, { method: 'POST', body: formData });
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setNotice(`Belge yüklendi: ${doc.originalName}`);
      setAnswer((current) =>
        current?.childId === childId && current.documents ? { ...current, documents: [doc, ...current.documents] } : current
      );
    } catch (err) {
      if (err.status === 400) {
        setUploadError('Dosya yüklenemedi. Yalnızca 10 MB altı PDF, JPEG veya PNG yüklenebilir.');
      } else if (err.status === 403) {
        setUploadError(NO_ACCESS);
      } else {
        setUploadError('Dosya yüklenemedi. Lütfen tekrar deneyin.');
      }
    }
    setUploading(false);
  }

  async function handleFileAction(doc, download) {
    setActionError(null);
    try {
      const urlPath = `/api/documents/${doc.id}/file${download ? '?download=1' : ''}`;
      const blob = await apiBlob(urlPath);
      const blobUrl = URL.createObjectURL(blob);
      if (download) {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = doc.originalName;
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setActionError(err.status === 403 ? NO_ACCESS : 'Belge açılamadı.');
    }
  }

  return (
    <>
      <form noValidate onSubmit={handleUpload} style={formStyle}>
        <h2 style={{ marginTop: 0, fontSize: 16 }}>Belge yükle</h2>
        <label style={{ display: 'block', fontSize: 13 }}>
          Dosya (PDF, JPEG veya PNG, en fazla 10 MB)
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(e) => {
              setSelectedFile(e.target.files?.[0] || null);
              setUploadError(null);
            }}
            style={{ display: 'block', marginTop: 6 }}
          />
        </label>
        {uploadError && (
          <p role="alert" style={errorStyle}>
            {uploadError}
          </p>
        )}
        <div style={{ marginTop: 12 }}>
          <button type="submit" disabled={uploading} style={primaryButtonStyle}>
            Yükle
          </button>
        </div>
      </form>

      {notice && <p role="status">{notice}</p>}
      {actionError && (
        <p role="alert" style={errorStyle}>
          {actionError}
        </p>
      )}

      <h2 style={{ fontSize: 16 }}>Yüklenen belgeler</h2>
      {!loaded && <p>Belgeler yükleniyor…</p>}
      {loaded?.error && (
        <p role="alert" style={errorStyle}>
          {loaded.error}
        </p>
      )}
      {loaded?.documents && loaded.documents.length === 0 && <p>Henüz belge yüklenmedi.</p>}
      {loaded?.documents && loaded.documents.length > 0 && (
        <ul style={{ padding: 0, listStyle: 'none' }}>
          {loaded.documents.map((doc) => (
            <li key={doc.id} data-testid="document" style={itemStyle}>
              <div>
                <strong>{doc.originalName}</strong>
                <div style={{ fontSize: 13 }}>
                  {ALLOWED_TYPES[doc.mimeType] || doc.mimeType} · {doc.uploadedByName} · {formatUploadDate(doc.uploadedAt)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => handleFileAction(doc, false)}>
                  Görüntüle
                </button>
                <button type="button" onClick={() => handleFileAction(doc, true)}>
                  İndir
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
