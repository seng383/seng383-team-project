import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from './api.js';
import { addDays, mondayOf, weekLabel } from './dates.js';

const NO_ACCESS = 'Bu çocuğa erişim izniniz yok.';
const errorStyle = { color: '#b3261e' };
const primaryButtonStyle = { padding: '8px 14px', color: '#ffffff', background: '#3b6ea5', border: 'none', borderRadius: 4, fontWeight: 'bold' };
const weekButtonStyle = { width: 36, height: 36, background: '#ffffff', border: '1px solid #999999', borderRadius: 4, fontSize: 18 };
const panelStyle = {
  padding: 16,
  background: '#ffffff',
  border: '1px solid #999999',
  borderRadius: 6,
};
const badgeStyle = {
  display: 'inline-block',
  padding: '3px 8px',
  fontSize: 12,
  fontWeight: 'bold',
  background: '#e8f0fe',
  color: '#1a4b8c',
  border: '1px solid #9ab6df',
  borderRadius: 4,
  marginBottom: 8,
};
const disclaimerStyle = {
  marginTop: 12,
  padding: 10,
  fontSize: 13,
  background: '#f2f2f2',
  borderLeft: '3px solid #3b6ea5',
};
const feedbackButtonStyle = (selected) => ({
  padding: '6px 12px',
  borderRadius: 4,
  border: selected ? '2px solid #3b6ea5' : '1px solid #999999',
  background: selected ? '#e8f0fe' : '#ffffff',
  fontWeight: selected ? 'bold' : 'normal',
});

export default function AiSummaryPanel() {
  const { childId } = useParams();
  const [week, setWeek] = useState(() => mondayOf(new Date()));
  const [state, setState] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [feedbackSaving, setFeedbackSaving] = useState(false);

  const key = `${childId}:${week}`;

  useEffect(() => {
    let latest = true;
    setActionError(null);
    api(`/api/children/${childId}/summaries?week=${week}`)
      .then((data) => latest && setState({ key, summary: data.summary, emptyMessage: null }))
      .catch((err) =>
        latest && setState({ key, error: err.status === 403 ? NO_ACCESS : 'Özet bilgisi yüklenemedi.' })
      );
    return () => {
      latest = false;
    };
  }, [childId, week, key]);

  const loaded = state?.key === key ? state : null;

  // An answer for the week shown before must not replace the week on the screen now.
  function showAnswer(next) {
    setState((current) => (current?.key === key ? next : current));
  }

  async function handleGenerate() {
    setGenerating(true);
    setActionError(null);
    try {
      const data = await api(`/api/children/${childId}/summaries`, {
        method: 'POST',
        body: { week },
      });
      if (data.empty) {
        showAnswer({ key, summary: null, emptyMessage: data.message });
      } else {
        showAnswer({ key, summary: data.summary, emptyMessage: null });
      }
    } catch (err) {
      if (err.status === 502) {
        setActionError('Yapay zekâ özeti şu anda oluşturulamadı. Lütfen daha sonra tekrar deneyin.');
      } else if (err.status === 403) {
        setActionError(NO_ACCESS);
      } else {
        setActionError('Özet oluşturulamadı. Lütfen tekrar deneyin.');
      }
    }
    setGenerating(false);
  }

  async function handleFeedback(value) {
    if (!loaded?.summary) return;
    setFeedbackSaving(true);
    setActionError(null);
    try {
      await api(`/api/summaries/${loaded.summary.id}/feedback`, {
        method: 'PUT',
        body: { value },
      });
      setState((current) =>
        current?.key === key && current.summary
          ? { ...current, summary: { ...current.summary, feedback: value } }
          : current
      );
    } catch (err) {
      setActionError(err.status === 403 ? NO_ACCESS : 'Geri bildirim kaydedilemedi.');
    }
    setFeedbackSaving(false);
  }

  const summary = loaded?.summary;

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" aria-label="Önceki hafta" onClick={() => setWeek((w) => addDays(w, -7))} style={weekButtonStyle}>
            ‹
          </button>
          <strong data-testid="summary-week-label">{weekLabel(week)}</strong>
          <button type="button" aria-label="Sonraki hafta" onClick={() => setWeek((w) => addDays(w, 7))} style={weekButtonStyle}>
            ›
          </button>
        </div>

        <button type="button" disabled={generating || !loaded} onClick={handleGenerate} style={primaryButtonStyle}>
          {generating ? 'Özet oluşturuluyor…' : summary ? 'Özeti yenile' : 'Haftalık özet oluştur'}
        </button>
      </div>

      {!loaded && <p>Özet yükleniyor…</p>}
      {loaded?.error && (
        <p role="alert" style={errorStyle}>
          {loaded.error}
        </p>
      )}
      {actionError && (
        <p role="alert" style={errorStyle}>
          {actionError}
        </p>
      )}
      {loaded?.emptyMessage && <p data-testid="summary-empty">{loaded.emptyMessage}</p>}
      {loaded && !loaded.error && !summary && !loaded.emptyMessage && (
        <p>Bu hafta için henüz özet oluşturulmadı. Özet almak için yukarıdaki düğmeye tıklayın.</p>
      )}

      {summary && (
        <section data-testid="ai-summary" style={panelStyle}>
          <span data-testid="ai-label" style={badgeStyle}>
            {summary.label}
          </span>
          <p data-testid="ai-text" style={{ margin: '8px 0', lineHeight: 1.5 }}>
            {summary.summaryText}
          </p>
          <p data-testid="ai-disclaimer" style={disclaimerStyle}>
            {summary.disclaimer}
          </p>

          <h3 style={{ fontSize: 14, marginTop: 16 }}>Dayanak kayıtlar</h3>
          <ul data-testid="ai-sources" style={{ paddingLeft: 20 }}>
            {summary.sources.map((src) => (
              <li key={`${src.type}-${src.id}`}>
                <Link to={src.path}>{src.label}</Link>
              </li>
            ))}
          </ul>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16 }}>
            <span style={{ fontSize: 13 }}>Bu özet faydalı oldu mu?</span>
            <button
              type="button"
              disabled={feedbackSaving}
              aria-pressed={summary.feedback === 'helpful'}
              onClick={() => handleFeedback('helpful')}
              style={feedbackButtonStyle(summary.feedback === 'helpful')}
            >
              Faydalı
            </button>
            <button
              type="button"
              disabled={feedbackSaving}
              aria-pressed={summary.feedback === 'incorrect'}
              onClick={() => handleFeedback('incorrect')}
              style={feedbackButtonStyle(summary.feedback === 'incorrect')}
            >
              Hatalı
            </button>
          </div>
        </section>
      )}
    </>
  );
}
