// src/components/listening/level/TeacherLevelBank.jsx
// Tab "Listening theo trình độ" trong trang Listening của giáo viên:
// ngân hàng bài IELTS A1–B2 (học sinh nhận ngẫu nhiên) + kết quả học sinh.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { listeningLevelService } from '@/services/listeningLevelService';
import { IELTS_TYPE_MAP, LISTENING_LEVELS, LEVEL_MAP, PASS_PERCENT } from '@/constants/listeningLevels';
import Loading from '@/components/common/Loading';
import ErrorState from '@/components/common/ErrorState';
import EmptyState from '@/components/common/EmptyState';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import TestBuilderModal from './TestBuilderModal';

const chip = (active, lv) => ({
  padding: '7px 14px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 700,
  border: `1.5px solid ${active ? (lv?.ink || 'var(--t-rose-mid)') : 'var(--t-border)'}`,
  background: active ? (lv?.body || 'var(--t-pink-50)') : '#fff',
  color: lv?.ink || 'var(--t-rose)',
});

const fmtDur = (s) => (s ? `${Math.floor(s / 60)}p${String(s % 60).padStart(2, '0')}s` : '—');

export default function TeacherLevelBank({ teacherId }) {
  const [tests, setTests]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [level, setLevel]     = useState('all');
  const [view, setView]       = useState('bank');   // bank | results
  const [editing, setEditing] = useState(null);     // null | 'new' | test
  const [deleting, setDeleting] = useState(null);
  const [results, setResults] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setTests(await listeningLevelService.listTests(teacherId)); }
    catch { setError('Không tải được ngân hàng bài nghe. Kiểm tra đã chạy migration 020 trên Supabase chưa.'); }
    finally { setLoading(false); }
  }, [teacherId]);

  useEffect(() => { if (teacherId) load(); }, [teacherId, load]);

  useEffect(() => {
    if (view !== 'results' || !tests.length) return;
    setResults(null);
    listeningLevelService.getResults(tests.map(t => t.id)).then(setResults).catch(() => setResults([]));
  }, [view, tests]);

  const counts = useMemo(() => Object.fromEntries(LISTENING_LEVELS.map(l => [l.code, tests.filter(t => t.level === l.code).length])), [tests]);
  const shown = level === 'all' ? tests : tests.filter(t => t.level === level);
  const titleOf = useMemo(() => Object.fromEntries(tests.map(t => [t.id, t.title])), [tests]);

  const togglePublish = async (t) => {
    setTests(ts => ts.map(x => (x.id === t.id ? { ...x, published: !t.published } : x)));
    try { await listeningLevelService.setPublished(t.id, !t.published); }
    catch { setTests(ts => ts.map(x => (x.id === t.id ? { ...x, published: t.published } : x))); }
  };

  const doDelete = async () => {
    const t = deleting;
    setDeleting(null);
    try { await listeningLevelService.deleteTest(t.id); setTests(ts => ts.filter(x => x.id !== t.id)); }
    catch { setError('Xoá bài thất bại, vui lòng thử lại.'); }
  };

  if (loading) return <Loading text="Đang tải ngân hàng bài nghe..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <div className="t-card" style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <div style={{ fontSize: 13, color: 'var(--t-muted)', lineHeight: 1.6, flex: '1 1 320px' }}>
          Học sinh vào <b>Listening</b> → nhấn 1 trình độ → nhận <b>ngẫu nhiên 1 bài</b> đang hiển thị của trình độ đó.
          Đạt từ <b>{PASS_PERCENT}%</b> là qua bài; chưa đạt phải làm lại đúng bài đó.
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="t-btn" onClick={() => setView(v => (v === 'bank' ? 'results' : 'bank'))}>
            {view === 'bank' ? '📊 Kết quả học sinh' : '📚 Ngân hàng bài'}
          </button>
          <button className="t-btn t-btn-primary" onClick={() => setEditing('new')}>+ Tạo bài nghe</button>
        </div>
      </div>

      {view === 'bank' ? (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }} role="tablist" aria-label="Lọc theo trình độ">
            <button role="tab" aria-selected={level === 'all'} style={chip(level === 'all')} onClick={() => setLevel('all')}>Tất cả · {tests.length}</button>
            {LISTENING_LEVELS.map(lv => (
              <button key={lv.code} role="tab" aria-selected={level === lv.code} style={chip(level === lv.code, lv)} onClick={() => setLevel(lv.code)}>
                {lv.code} · {counts[lv.code]}
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <div className="t-card">
              <EmptyState icon="🎧" title="Chưa có bài nghe" message='Nhấn "+ Tạo bài nghe" để thêm bài cho trình độ này.' />
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
              {shown.map(t => {
                const lv = LEVEL_MAP[t.level];
                const types = [...new Set((t.question_groups || []).map(g => g.type))];
                return (
                  <div key={t.id} className="t-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10, opacity: t.published ? 1 : 0.7 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span style={{ fontFamily: "'Baloo 2', sans-serif", fontWeight: 800, fontSize: 15, padding: '1px 10px', borderRadius: 8, background: lv.body, color: lv.ink, border: `2px solid ${lv.tab}` }}>{t.level}</span>
                      {!t.teacher_id && <span className="t-badge t-badge-amber">Bài mẫu</span>}
                      <span style={{ flex: 1 }} />
                      <span className={`t-badge ${t.published ? 't-badge-mint' : 't-badge-red'}`}>{t.published ? 'Đang hiển thị' : 'Đang ẩn'}</span>
                    </div>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 14.5, lineHeight: 1.4 }}>{t.title}</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {types.map(ty => <span key={ty} className="t-badge t-badge-lav">{IELTS_TYPE_MAP[ty]?.label || ty}</span>)}
                    </div>
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--t-muted)' }}>
                      {t.total_questions} câu · {t.audio_url ? '🎵 File audio' : '🔊 Giọng đọc máy'} · {t.stats.attempts} lượt làm · {t.stats.passed} lượt đạt
                    </p>
                    <div style={{ display: 'flex', gap: 6, marginTop: 'auto', flexWrap: 'wrap' }}>
                      <button className="t-btn t-btn-sm" onClick={() => setEditing(t)}>✏️ Sửa</button>
                      <button className="t-btn t-btn-sm" onClick={() => togglePublish(t)}>{t.published ? '🙈 Ẩn' : '👁 Hiển thị'}</button>
                      <button className="t-btn t-btn-sm t-btn-danger" onClick={() => setDeleting(t)}>Xoá</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="t-card" style={{ padding: 0 }}>
          {!results ? <div style={{ padding: 20 }}><Loading text="Đang tải kết quả..." /></div>
            : results.length === 0 ? <EmptyState icon="📊" title="Chưa có lịch sử làm bài." />
            : (
              <div className="t-table-wrap">
                <table className="t-table">
                  <thead>
                    <tr><th>Học sinh</th><th>Bài</th><th>Trình độ</th><th>Điểm</th><th>Kết quả</th><th>Thời gian</th><th>Ngày</th></tr>
                  </thead>
                  <tbody>
                    {results.map(r => (
                      <tr key={r.id}>
                        <td style={{ fontWeight: 600 }}>{r.student?.full_name || 'Học sinh'}</td>
                        <td>{titleOf[r.test_id] || '—'}</td>
                        <td>{r.level}</td>
                        <td>{r.correct_count}/{r.total_questions} · {Math.round(r.score || 0)}%</td>
                        <td><span className={`t-badge ${r.passed ? 't-badge-mint' : 't-badge-red'}`}>{r.passed ? 'Đạt' : 'Chưa đạt'}</span></td>
                        <td>{fmtDur(r.duration_seconds)}</td>
                        <td>{new Date(r.completed_at).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      )}

      {editing && (
        <TestBuilderModal
          teacherId={teacherId}
          initial={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setTests(ts => {
              const prev = ts.find(x => x.id === saved.id);
              const row = { ...saved, stats: prev?.stats || { attempts: 0, passed: 0 } };
              return prev ? ts.map(x => (x.id === saved.id ? row : x)) : [row, ...ts];
            });
            setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        dangerous
        title="Xoá bài nghe?"
        message={`Bài "${deleting?.title || ''}" và toàn bộ lịch sử làm bài của học sinh sẽ bị xoá.`}
        confirmLabel="Xoá"
        onConfirm={doDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
