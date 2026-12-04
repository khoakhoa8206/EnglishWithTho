// src/pages/student/ListeningPage.jsx
// LISTENING theo trình độ: chọn A1–B2 → hệ thống bốc ngẫu nhiên 1 bài IELTS → làm bài → ≥ 80% là qua bài.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { listeningLevelService } from '@/services/listeningLevelService';
import { LISTENING_LEVELS, LEVEL_MAP, PASS_PERCENT } from '@/constants/listeningLevels';
import { countMarks, numberQuestions } from '@/utils/listeningGrading';
import AudioPlayer from '@/components/common/AudioPlayer';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import Loading from '@/components/common/Loading';
import ErrorState from '@/components/common/ErrorState';
import EmptyState from '@/components/common/EmptyState';
import LevelFolder, { levelStyle } from '@/components/listening/level/LevelFolder';
import IeltsQuestionGroup from '@/components/listening/level/IeltsQuestionGroup';
import TtsPlayer from '@/components/listening/level/TtsPlayer';
import '@/components/listening/level/listeningLevel.css';

const DRAW_MS = 1100;
const storeKey = (attemptId) => `ll-answers-${attemptId}`;
const readDraft = (attemptId) => {
  try { return JSON.parse(localStorage.getItem(storeKey(attemptId)) || '{}') || {}; } catch { return {}; }
};
const writeDraft = (attemptId, answers) => {
  try { localStorage.setItem(storeKey(attemptId), JSON.stringify(answers)); } catch { /* bỏ qua */ }
};
const clearDraft = (attemptId) => { try { localStorage.removeItem(storeKey(attemptId)); } catch { /* bỏ qua */ } };

const fmtTime = (s) => {
  const v = Math.max(0, Math.floor(s || 0));
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
};

const isAnswered = (v) => (Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== '');

export default function ListeningPage() {
  const { profile } = useAuth();
  const studentId = profile?.id;

  const [overview, setOverview] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [draw, setDraw]         = useState(null);   // { level, phase: 'shuffling' | 'ready', session? , error? }
  const [session, setSession]   = useState(null);   // { attempt, test, mode }
  const [result, setResult]     = useState(null);

  const loadOverview = useCallback(async () => {
    if (!studentId) return;
    setLoading(true); setError('');
    try { setOverview(await listeningLevelService.getLevelOverview(studentId)); }
    catch { setError('Không tải được danh sách bài nghe. Vui lòng thử lại.'); }
    finally { setLoading(false); }
  }, [studentId]);

  useEffect(() => { loadOverview(); }, [loadOverview]);

  const openLevel = async (code) => {
    setDraw({ level: code, phase: 'shuffling' });
    const wait = new Promise(r => setTimeout(r, DRAW_MS));
    try {
      const [s] = await Promise.all([listeningLevelService.startLevel(studentId, code), wait]);
      if (!s.test) { setDraw({ level: code, phase: 'error', error: 'Trình độ này chưa có bài nghe.' }); return; }
      setDraw({ level: code, phase: 'ready', session: s });
    } catch {
      await wait;
      setDraw({ level: code, phase: 'error', error: 'Không bốc được bài. Vui lòng thử lại.' });
    }
  };

  const startTest = () => { setSession(draw.session); setResult(null); setDraw(null); window.scrollTo(0, 0); };
  const backToLevels = () => { setSession(null); setResult(null); loadOverview(); window.scrollTo(0, 0); };

  if (!studentId) return <EmptyState icon="🔒" title="Vui lòng đăng nhập" />;

  // ── Kết quả ──
  if (session && result) {
    return (
      <ResultView
        session={session}
        result={result}
        onNext={() => { const lv = session.test.level; backToLevels(); openLevel(lv); }}
        onBack={backToLevels}
      />
    );
  }

  // ── Làm bài ──
  if (session) {
    return (
      <TestRunner
        key={session.attempt.id}
        session={session}
        studentId={studentId}
        onExit={backToLevels}
        onSubmitted={(r) => { setResult(r); window.scrollTo(0, 0); }}
      />
    );
  }

  // ── Chọn trình độ ──
  const infoByLevel = Object.fromEntries((overview || []).map(o => [o.level, o]));
  return (
    <div className="ll-page">
      <div className="ll-wrap">
        <header className="ll-hero">
          <span className="ll-hero-badge">🎧 IELTS LISTENING PRACTICE</span>
          <h1>Listening</h1>
          <p>Chọn trình độ của bạn — hệ thống sẽ bốc <b>ngẫu nhiên</b> một bài nghe cho bạn.</p>
          <div className="ll-rules">
            <span className="ll-rule">🎲 Bài được chọn ngẫu nhiên</span>
            <span className="ll-rule">✅ Đạt từ {PASS_PERCENT}% để qua bài</span>
            <span className="ll-rule">↻ Chưa đạt thì làm lại đúng bài đó</span>
          </div>
        </header>

        {loading ? (
          <div className="ll-card" style={{ textAlign: 'center' }}><Loading text="Đang tải các trình độ..." /></div>
        ) : error ? (
          <div className="ll-card"><ErrorState message={error} onRetry={loadOverview} /></div>
        ) : (
          <div className="ll-folders">
            {LISTENING_LEVELS.map(lv => (
              <LevelFolder key={lv.code} level={lv} info={infoByLevel[lv.code]} onOpen={openLevel} busy={!!draw} />
            ))}
          </div>
        )}
      </div>

      {draw && <DrawOverlay draw={draw} onStart={startTest} onClose={() => { setDraw(null); loadOverview(); }} />}
    </div>
  );
}

// ─── Hộp "bốc bài" ───────────────────────────────────────────────────────────
function DrawOverlay({ draw, onStart, onClose }) {
  const lv = LEVEL_MAP[draw.level];
  const s = draw.session;
  const startRef = useRef(null);
  useEffect(() => { if (draw.phase === 'ready') startRef.current?.focus(); }, [draw.phase]);

  const msg = {
    new:    'Đây là bài của bạn. Nghe kỹ và làm thật tốt nhé!',
    retry:  `Lần trước bạn chưa đạt ${PASS_PERCENT}% ở bài này. Làm lại để qua bài nhé!`,
    resume: 'Bạn đang làm dở bài này — tiếp tục thôi!',
  };

  return (
    <div className="ll-overlay" role="dialog" aria-modal="true" aria-label="Bốc bài ngẫu nhiên">
      <div className="ll-draw" style={levelStyle(lv)}>
        <div className={`ll-draw-cards ${draw.phase === 'shuffling' ? 'shuffling' : ''}`} aria-hidden="true">
          <span className="ll-draw-card">?</span>
          <span className="ll-draw-card">?</span>
          <span className="ll-draw-card">{draw.phase === 'ready' ? '🎧' : lv.code}</span>
        </div>

        {draw.phase === 'shuffling' && (
          <>
            <h3>Đang bốc bài {lv.code}...</h3>
            <p>Hệ thống đang chọn ngẫu nhiên một bài cho bạn.</p>
          </>
        )}

        {draw.phase === 'ready' && s && (
          <>
            <p style={{ marginBottom: 2 }}>
              {s.mode === 'retry' ? <span className="ll-chip ll-chip-warn">↻ Làm lại</span>
                : s.mode === 'resume' ? <span className="ll-chip ll-chip-info">⏳ Đang làm dở</span>
                : <span className="ll-chip ll-chip-ok">🎲 Bài mới</span>}
            </p>
            <h3>{s.test.title}</h3>
            <p>{msg[s.mode]}</p>
            <p style={{ fontSize: 13 }}>{countMarks(s.test.question_groups)} câu hỏi · Đạt từ {PASS_PERCENT}%</p>
            <div className="ll-btn-row" style={{ marginTop: 14 }}>
              <button ref={startRef} type="button" className="ll-btn" onClick={onStart}>Bắt đầu làm bài →</button>
            </div>
          </>
        )}

        {draw.phase === 'error' && (
          <>
            <h3>Chưa bốc được bài</h3>
            <p>{draw.error}</p>
            <div className="ll-btn-row" style={{ marginTop: 14 }}>
              <button type="button" className="ll-btn ll-btn-ghost" onClick={onClose}>Đóng</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Màn hình làm bài ────────────────────────────────────────────────────────
function useElapsed(startedAt, running) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  return (now - new Date(startedAt).getTime()) / 1000;
}

function ListenBox({ test }) {
  return (
    <div className="ll-card">
      <p className="ll-section-label">BÀI NGHE</p>
      {test.audio_url
        ? <AudioPlayer src={test.audio_url} compact />
        : <TtsPlayer transcript={test.transcript} />}
    </div>
  );
}

function TestRunner({ session, studentId, onExit, onSubmitted }) {
  const { attempt, test } = session;
  const lv = LEVEL_MAP[test.level];
  const groups = test.question_groups || [];
  const [answers, setAnswers] = useState(() => readDraft(attempt.id));
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const elapsed = useElapsed(attempt.started_at, !submitting);

  const nums = useMemo(() => numberQuestions(groups), [groups]);
  const total = countMarks(groups);
  // Số câu đã làm (câu chọn 2 đáp án tính theo số chữ cái đã chọn)
  const answered = nums.reduce((s, n) => {
    const v = answers[n.key];
    const marks = n.end - n.start + 1;
    if (Array.isArray(v)) return s + Math.min(marks, v.length);
    return s + (isAnswered(v) ? marks : 0);
  }, 0);

  const setAnswer = (key, value) => setAnswers(a => {
    const next = { ...a, [key]: value };
    writeDraft(attempt.id, next);
    return next;
  });

  const submit = async () => {
    setConfirmSubmit(false); setSubmitting(true); setError('');
    try {
      const r = await listeningLevelService.submitAttempt({ attempt, test, studentId, answers });
      clearDraft(attempt.id);
      onSubmitted({ ...r, answers });
    } catch {
      setError('Nộp bài chưa thành công. Kiểm tra mạng rồi nhấn "Hoàn thành bài tập" lần nữa.');
      setSubmitting(false);
    }
  };

  return (
    <div className="ll-page" style={levelStyle(lv)}>
      <div className="ll-wrap-narrow">
        <div className="ll-topbar">
          <button type="button" className="ll-back" onClick={() => setConfirmExit(true)} aria-label="Quay lại chọn trình độ">←</button>
          <span className="ll-level-pill">{lv.code}</span>
          <div className="ll-topbar-title">
            <b>{test.title}</b>
            <span>Đã làm {answered}/{total} câu</span>
          </div>
          <span className="ll-timer" aria-label="Thời gian làm bài">⏱ {fmtTime(elapsed)}</span>
        </div>

        <ListenBox test={test} />

        {groups.map((g, gi) => (
          <IeltsQuestionGroup key={gi} groups={groups} groupIdx={gi} answers={answers} onChange={setAnswer} />
        ))}

        {error && <div className="ll-card" role="alert" style={{ color: '#C85454', fontWeight: 600 }}>⚠️ {error}</div>}

        <div className="ll-submit-bar">
          <button type="button" className="ll-btn ll-btn-ok" style={{ minWidth: 240 }} disabled={submitting}
            onClick={() => (answered < total ? setConfirmSubmit(true) : submit())}>
            {submitting ? 'Đang chấm bài...' : '✓ Hoàn thành bài tập'}
          </button>
          <small>{total} câu · cần đúng từ {Math.ceil((total * PASS_PERCENT) / 100)} câu ({PASS_PERCENT}%) để qua bài</small>
        </div>
      </div>

      <ConfirmDialog
        open={confirmSubmit}
        icon="📝"
        title="Nộp bài?"
        message={`Bạn còn ${total - answered} câu chưa làm. Câu bỏ trống sẽ tính là sai.`}
        confirmLabel="Nộp bài"
        cancelLabel="Làm tiếp"
        onConfirm={submit}
        onCancel={() => setConfirmSubmit(false)}
      />
      <ConfirmDialog
        open={confirmExit}
        icon="🎧"
        title="Tạm rời bài?"
        message="Bài này vẫn được giữ cho bạn. Lần sau nhấn vào trình độ này, bạn sẽ tiếp tục đúng bài này (không đổi được bài khác)."
        confirmLabel="Rời bài"
        cancelLabel="Ở lại"
        onConfirm={onExit}
        onCancel={() => setConfirmExit(false)}
      />
    </div>
  );
}

// ─── Kết quả + xem lại ───────────────────────────────────────────────────────
function ResultView({ session, result, onNext, onBack }) {
  const { test } = session;
  const lv = LEVEL_MAP[test.level];
  const groups = test.question_groups || [];
  const review = Object.fromEntries(result.items.map(i => [i.key, i]));
  const pct = Math.round(result.score);
  const R = 56, C = 2 * Math.PI * R;
  const color = result.passed ? '#3E9B6A' : '#E0A93C';

  return (
    <div className="ll-page" style={levelStyle(lv)}>
      <div className="ll-wrap-narrow">
        <div className="ll-card ll-result">
          <div className="ll-ring" role="img" aria-label={`Điểm ${pct}%`}>
            <svg viewBox="0 0 132 132">
              <circle cx="66" cy="66" r={R} fill="none" stroke="#E8EEF3" strokeWidth="12" />
              <circle cx="66" cy="66" r={R} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round"
                strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
            </svg>
            <span className="ll-ring-num">{pct}%<small>Cần {PASS_PERCENT}%</small></span>
          </div>
          <h2 style={{ color: result.passed ? '#3E9B6A' : '#B8842A' }}>
            {result.passed ? '🎉 Đạt — Bạn đã qua bài!' : 'Chưa đạt'}
          </h2>
          <p>
            {result.passed
              ? `Tuyệt vời! Nhấn "Bài tiếp theo" để nhận một bài ${lv.code} ngẫu nhiên khác.`
              : `Bạn cần đúng từ ${PASS_PERCENT}% để qua bài. Câu sai được đánh dấu đỏ — nghe lại thật kỹ rồi làm lại bài này nhé. Đáp án và transcript sẽ hiện khi bạn qua bài.`}
          </p>
          <div className="ll-stats">
            <div className="ll-stat"><b>{result.correct}/{result.total}</b><span>Câu đúng</span></div>
            <div className="ll-stat"><b>{fmtTime(result.durationSeconds)}</b><span>Thời gian</span></div>
            <div className="ll-stat"><b>{lv.code}</b><span>{lv.name}</span></div>
          </div>
          <div className="ll-btn-row">
            {result.passed
              ? <button type="button" className="ll-btn ll-btn-ok" onClick={onNext}>🎲 Bài tiếp theo ({lv.code})</button>
              : <button type="button" className="ll-btn" onClick={onNext}>↻ Làm lại bài này</button>}
            <button type="button" className="ll-btn ll-btn-ghost" onClick={onBack}>Chọn trình độ khác</button>
          </div>
        </div>

        <ListenBox test={test} />

        {result.passed && test.transcript && (
          <div className="ll-card">
            <details className="ll-details">
              <summary>📄 Xem transcript</summary>
              <p className="ll-transcript">{test.transcript}</p>
            </details>
          </div>
        )}

        <p className="ll-section-label" style={{ background: 'rgba(255,255,255,.85)', display: 'inline-block', padding: '4px 10px', borderRadius: 8 }}>
          XEM LẠI BÀI · <span style={{ color: '#3E9B6A' }}>xanh = đúng</span> · <span style={{ color: '#C85454' }}>đỏ = sai</span>{!result.passed && ' · đáp án hiện khi qua bài'}
        </p>
        {groups.map((g, gi) => (
          <IeltsQuestionGroup key={gi} groups={groups} groupIdx={gi} answers={result.answers} review={review} showKey={result.passed} idPrefix="llr" />
        ))}
      </div>
    </div>
  );
}
