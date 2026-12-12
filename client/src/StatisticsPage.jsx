import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from './api.js';
import { AREA_LABELS } from './ChildTasksPage.jsx';
import { addDays, mondayOf, weekLabel } from './dates.js';

const NO_ACCESS = 'Bu çocuğa erişim izniniz yok.';
const errorStyle = { color: '#b3261e' };
const weekButtonStyle = { width: 36, height: 36, background: '#ffffff', border: '1px solid #999999', borderRadius: 4, fontSize: 18 };
const cardStyle = {
  padding: 16,
  marginBottom: 12,
  background: '#ffffff',
  border: '1px solid #999999',
  borderRadius: 6,
};
const barTrackStyle = {
  height: 10,
  background: '#e5e5e5',
  borderRadius: 4,
  overflow: 'hidden',
  marginTop: 6,
};

export default function StatisticsPage() {
  const { childId } = useParams();
  const [week, setWeek] = useState(() => mondayOf(new Date()));
  const [answer, setAnswer] = useState(null);

  useEffect(() => {
    let latest = true;
    api(`/api/children/${childId}/statistics?week=${week}`)
      .then((stats) => latest && setAnswer({ key: `${childId}:${week}`, stats }))
      .catch((err) =>
        latest && setAnswer({ key: `${childId}:${week}`, error: err.status === 403 ? NO_ACCESS : 'İstatistikler yüklenemedi.' })
      );
    return () => {
      latest = false;
    };
  }, [childId, week]);

  const loaded = answer?.key === `${childId}:${week}` ? answer : null;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <button type="button" aria-label="Önceki hafta" onClick={() => setWeek((w) => addDays(w, -7))} style={weekButtonStyle}>
          ‹
        </button>
        <strong data-testid="stats-week-label">{weekLabel(week)}</strong>
        <button type="button" aria-label="Sonraki hafta" onClick={() => setWeek((w) => addDays(w, 7))} style={weekButtonStyle}>
          ›
        </button>
      </div>

      {!loaded && <p>İstatistikler yükleniyor…</p>}
      {loaded?.error && (
        <p role="alert" style={errorStyle}>
          {loaded.error}
        </p>
      )}
      {loaded?.stats?.empty && (
        <p data-testid="stats-empty">Bu hafta için görev bulunmuyor.</p>
      )}
      {loaded?.stats && !loaded.stats.empty && (
        <>
          <div data-testid="stats-total" style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <h2 style={{ margin: 0, fontSize: 16 }}>Haftalık tamamlanma oranı</h2>
              <strong style={{ fontSize: 20 }}>%{loaded.stats.rate}</strong>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 13 }}>
              {loaded.stats.completed} / {loaded.stats.total} görev tamamlandı
            </p>
            <div style={barTrackStyle}>
              <div style={{ width: `${loaded.stats.rate}%`, height: '100%', background: '#3b6ea5' }} />
            </div>
          </div>

          <h3 style={{ fontSize: 15 }}>Gelişim alanlarına göre</h3>
          <ul style={{ padding: 0, listStyle: 'none' }}>
            {loaded.stats.byArea.map((item) => (
              <li key={item.area} data-testid={`stats-area-${item.area}`} style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{AREA_LABELS[item.area] || item.area}</strong>
                  <span>
                    %{item.rate} ({item.completed}/{item.total})
                  </span>
                </div>
                <div style={barTrackStyle}>
                  <div style={{ width: `${item.rate}%`, height: '100%', background: '#3b6ea5' }} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
