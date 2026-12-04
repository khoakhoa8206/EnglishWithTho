// src/components/listening/level/TestBuilderModal.jsx
// Giáo viên tạo / sửa 1 bài Listening theo trình độ với các dạng bài IELTS.
import { useState } from 'react';
import { IELTS_TYPES, IELTS_TYPE_MAP, LETTERS, LISTENING_LEVELS, WORD_LIMITS } from '@/constants/listeningLevels';
import { countMarks, groupRange, kindOf, validateTest } from '@/utils/listeningGrading';
import { listeningLevelService } from '@/services/listeningLevelService';
import { aiListeningService } from '@/services/ai/aiService';
import AudioPlayer from '@/components/common/AudioPlayer';
import IeltsQuestionGroup from './IeltsQuestionGroup';
import TtsPlayer from './TtsPlayer';
import './listeningLevel.css';

const DEFAULT_LIMIT = 'NO MORE THAN TWO WORDS AND/OR A NUMBER';

const PLACEHOLDERS = {
  form_completion:     'VD: Name of hotel: ___',
  note_completion:     'VD: The tour starts at ___',
  table_completion:    'VD: Monday | ___ | £5',
  sentence_completion: 'VD: The library closes at ___ on Fridays.',
  short_answer:        'VD: What does Tom want to buy?',
  mcq_single:          'VD: Why is the woman calling?',
  mcq_multi:           'VD: Which TWO activities are free?',
  matching:            'VD: Museum',
  map_labelling:       'VD: Car park',
};

function newQuestion(kind) {
  if (kind === 'mcq') return { prompt: '', options: ['', '', ''], answer: '' };
  if (kind === 'multi') return { prompt: '', options: ['', '', '', '', ''], answer: '' };
  return { prompt: '', answer: '' };
}

function makeInstruction(g) {
  const t = IELTS_TYPE_MAP[g.type];
  if (g.type === 'mcq_multi') {
    const n = Number(g.pick) || 2;
    return `Choose ${n === 3 ? 'THREE' : 'TWO'} letters, A–E.`;
  }
  return t.defaultInstruction(g.word_limit || DEFAULT_LIMIT);
}

function newGroup(type) {
  const kind = IELTS_TYPE_MAP[type].kind;
  const g = {
    type,
    word_limit: kind === 'gap' ? DEFAULT_LIMIT : '',
    title: '',
    table_headers: type === 'table_completion' ? 'Column 1 | Column 2 | Column 3' : '',
    pick: 2,
    image_url: '',
    options: kind === 'match' ? LETTERS.slice(0, type === 'map_labelling' ? 6 : 5).map(key => ({ key, text: '' })) : [],
    questions: [newQuestion(kind), newQuestion(kind)],
    _autoInstr: true,
  };
  g.instruction = makeInstruction(g);
  return g;
}

const stripPrivate = (groups) => groups.map(g => Object.fromEntries(Object.entries(g).filter(([k]) => !k.startsWith('_'))));

const small = { fontSize: 11.5, color: 'var(--t-muted)', display: 'block', marginTop: 4, lineHeight: 1.5 };
const box = { border: '1px solid var(--t-border)', borderRadius: 12, padding: 14, background: '#FFFBFD' };
const row = { display: 'flex', gap: 8, alignItems: 'center' };
const input = { flex: 1, minWidth: 0, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--t-border)', fontFamily: 'inherit', fontSize: 13.5, outline: 'none', background: '#fff' };
const sectionTitle = { fontFamily: 'var(--t-font-head)', fontWeight: 700, fontSize: 15, margin: '18px 0 10px', color: 'var(--t-ink)' };

export default function TestBuilderModal({ teacherId, initial, onClose, onSaved }) {
  const [test, setTest] = useState(() => initial
    ? { ...initial, question_groups: (initial.question_groups || []).map(g => ({ ...g })) }
    : { title: '', level: 'A1', audio_url: '', transcript: '', published: true, question_groups: [newGroup('form_completion')] });
  const [addType, setAddType]   = useState('mcq_single');
  const [errors, setErrors]     = useState([]);
  const [saving, setSaving]     = useState(false);
  const [uploading, setUploading] = useState('');
  const [preview, setPreview]   = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState({});

  const set = (k, v) => setTest(t => ({ ...t, [k]: v }));
  const groups = test.question_groups;
  const setGroups = (fn) => setTest(t => ({ ...t, question_groups: fn(t.question_groups) }));
  const updateGroup = (gi, patch) => setGroups(gs => gs.map((g, i) => {
    if (i !== gi) return g;
    const next = { ...g, ...patch };
    if (next._autoInstr && ('word_limit' in patch || 'pick' in patch)) next.instruction = makeInstruction(next);
    return next;
  }));

  const uploadAudio = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('audio/')) { setErrors(['Chỉ chấp nhận file audio (MP3, M4A, WAV...).']); return; }
    if (file.size > 50 * 1024 * 1024) { setErrors([`File quá lớn (${(file.size / 1048576).toFixed(1)}MB). Tối đa 50MB.`]); return; }
    setUploading('audio'); setErrors([]);
    try { set('audio_url', await listeningLevelService.uploadFile(teacherId, file, 'audio')); }
    catch (err) { setErrors(['Upload audio thất bại: ' + (err.message || '')]); }
    finally { setUploading(''); }
  };

  const save = async () => {
    const payload = { ...test, question_groups: stripPrivate(groups) };
    const errs = validateTest(payload);
    setErrors(errs);
    if (errs.length) return;
    setSaving(true);
    try {
      const saved = await listeningLevelService.saveTest(teacherId, payload);
      onSaved(saved);
    } catch (err) {
      setErrors(['Lưu thất bại: ' + (err.message || 'vui lòng thử lại.')]);
      setSaving(false);
    }
  };

  const moveGroup = (gi, dir) => setGroups(gs => {
    const j = gi + dir;
    if (j < 0 || j >= gs.length) return gs;
    const copy = [...gs];
    [copy[gi], copy[j]] = [copy[j], copy[gi]];
    return copy;
  });

  return (
    <div className="t-modal-overlay" onClick={e => e.target === e.currentTarget && !saving && onClose()}>
      <div className="t-modal" style={{ maxWidth: 920, width: '100%' }}>
        <div style={{ ...row, justifyContent: 'space-between', marginBottom: 4 }}>
          <h3 style={{ margin: 0 }}>{test.id ? '✏️ Sửa bài nghe' : '🎧 Tạo bài nghe theo trình độ'}</h3>
          <button className="t-btn t-btn-sm" onClick={() => setPreview(p => !p)}>{preview ? '✏️ Quay lại soạn' : '👁 Xem như học sinh'}</button>
        </div>
        <p style={{ margin: '0 0 6px', fontSize: 12.5, color: 'var(--t-muted)' }}>
          Học sinh nhấn vào trình độ sẽ nhận ngẫu nhiên 1 bài trong ngân hàng · đạt từ 80% để qua bài.
        </p>

        {preview ? (
          <div className="ll-preview-frame" style={{ marginTop: 10 }}>
            <div className="ll-card">
              <p className="ll-section-label">BÀI NGHE</p>
              {test.audio_url ? <AudioPlayer src={test.audio_url} compact /> : <TtsPlayer transcript={test.transcript} />}
            </div>
            {groups.map((g, gi) => (
              <IeltsQuestionGroup key={gi} groups={groups} groupIdx={gi} answers={previewAnswers}
                onChange={(k, v) => setPreviewAnswers(a => ({ ...a, [k]: v }))} idPrefix="llp" />
            ))}
          </div>
        ) : (
          <>
            {/* ── Thông tin chung ── */}
            <p style={sectionTitle}>1. Thông tin bài</p>
            <div className="t-field">
              <label htmlFor="llb-title">Tên bài *</label>
              <input id="llb-title" type="text" value={test.title} onChange={e => set('title', e.target.value)} placeholder="VD: Booking a hotel room" />
            </div>
            <div className="t-field">
              <label>Trình độ *</label>
              <div style={{ ...row, flexWrap: 'wrap' }}>
                {LISTENING_LEVELS.map(lv => (
                  <button key={lv.code} type="button" onClick={() => set('level', lv.code)}
                    style={{
                      padding: '8px 16px', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 700, fontSize: 13.5,
                      border: `2px solid ${test.level === lv.code ? lv.ink : 'var(--t-border)'}`,
                      background: test.level === lv.code ? lv.body : '#fff', color: lv.ink,
                    }}
                    aria-pressed={test.level === lv.code}>
                    {lv.code} <span style={{ fontWeight: 500, fontSize: 12 }}>· {lv.name}</span>
                  </button>
                ))}
              </div>
            </div>
            <label style={{ ...row, fontSize: 13.5, cursor: 'pointer', marginBottom: 6 }}>
              <input type="checkbox" checked={!!test.published} onChange={e => set('published', e.target.checked)} />
              Hiển thị cho học sinh (đưa vào danh sách bốc ngẫu nhiên)
            </label>

            {/* ── Audio ── */}
            <p style={sectionTitle}>2. Audio & transcript</p>
            <div className="t-field-row">
              <div className="t-field">
                <label htmlFor="llb-audio">Upload file audio</label>
                <input id="llb-audio" type="file" accept="audio/*" onChange={uploadAudio} disabled={!!uploading} />
                {uploading === 'audio' && <small style={small}>Đang upload...</small>}
              </div>
              <div className="t-field">
                <label htmlFor="llb-url">Hoặc dán URL audio</label>
                <input id="llb-url" type="url" value={test.audio_url || ''} onChange={e => set('audio_url', e.target.value)} placeholder="https://..." />
              </div>
            </div>
            {test.audio_url && <div style={{ marginBottom: 12 }}><AudioPlayer src={test.audio_url} compact /></div>}
            <div className="t-field">
              <label htmlFor="llb-tr">Transcript {test.audio_url ? '(học sinh xem sau khi nộp bài)' : '* — chưa có audio: học sinh nghe bằng giọng đọc máy'}</label>
              <textarea id="llb-tr" rows={6} value={test.transcript || ''} onChange={e => set('transcript', e.target.value)}
                placeholder={'Mỗi lượt nói 1 dòng, VD:\nReceptionist: Good morning, Riverside Hotel.\nWoman: Hi, I\'d like to book a room.'} />
              <small style={small}>Ghi "Tên: lời thoại" ở đầu mỗi dòng → giọng đọc máy đổi giọng theo từng người và không đọc tên.</small>
            </div>

            {/* ── Dạng bài ── */}
            <p style={sectionTitle}>3. Dạng bài IELTS · tổng {countMarks(groups)} câu</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {groups.map((g, gi) => (
                <GroupEditor key={gi} groups={groups} gi={gi} group={g} teacherId={teacherId} transcript={test.transcript}
                  level={test.level} onChange={patch => updateGroup(gi, patch)}
                  onMove={dir => moveGroup(gi, dir)} onRemove={() => setGroups(gs => gs.filter((_, i) => i !== gi))} />
              ))}
            </div>
            <div style={{ ...row, marginTop: 12, flexWrap: 'wrap' }}>
              <select value={addType} onChange={e => setAddType(e.target.value)} style={{ ...input, flex: '1 1 240px' }} aria-label="Chọn dạng bài để thêm">
                {IELTS_TYPES.map(t => <option key={t.value} value={t.value}>{t.label} — {t.vi}</option>)}
              </select>
              <button type="button" className="t-btn" onClick={() => setGroups(gs => [...gs, newGroup(addType)])}>+ Thêm dạng bài</button>
            </div>
          </>
        )}

        {errors.length > 0 && (
          <div className="t-error" style={{ marginTop: 14 }} role="alert">
            {errors.slice(0, 6).map((e, i) => <div key={i}>⚠️ {e}</div>)}
            {errors.length > 6 && <div>… và {errors.length - 6} lỗi khác</div>}
          </div>
        )}

        <div className="t-modal-foot" style={{ bottom: -28, marginBottom: -28, paddingBottom: 20, marginTop: 16, borderTop: '1px solid var(--t-border)', zIndex: 2 }}>
          <span style={{ marginRight: 'auto', alignSelf: 'center', fontSize: 12.5, color: 'var(--t-muted)' }}>{countMarks(groups)} câu · {test.level}</span>
          <button className="t-btn" onClick={onClose} disabled={saving}>Hủy</button>
          <button className="t-btn t-btn-primary" onClick={save} disabled={saving || !!uploading}>
            {saving ? 'Đang lưu...' : test.id ? 'Lưu thay đổi' : 'Lưu bài'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Soạn 1 dạng bài ─────────────────────────────────────────────────────────
function GroupEditor({ groups, gi, group: g, teacherId, transcript, level, onChange, onMove, onRemove }) {
  const type = IELTS_TYPE_MAP[g.type];
  const kind = kindOf(g);
  const [aiCount, setAiCount] = useState(5);
  const [aiBusy, setAiBusy]   = useState(false);
  const [aiError, setAiError] = useState('');
  const [imgBusy, setImgBusy] = useState(false);

  const setQ = (qi, patch) => onChange({ questions: g.questions.map((q, i) => (i === qi ? { ...q, ...patch } : q)) });
  const letters = (g.options || []).map((o, i) => o.key || LETTERS[i]);

  const runAI = async () => {
    setAiBusy(true); setAiError('');
    try {
      const out = await aiListeningService.generateGroup({
        transcript, type: g.type, typeLabel: type.label, kind, count: aiCount, level, wordLimit: g.word_limit || DEFAULT_LIMIT,
      });
      const empty = g.questions.every(q => !q.prompt?.trim() && !String(q.answer || '').trim());
      onChange({
        questions: empty ? out.questions : [...g.questions, ...out.questions],
        ...(out.title && !g.title ? { title: out.title } : {}),
        ...(kind === 'match' && out.options.length ? { options: out.options } : {}),
      });
    } catch (e) { setAiError(e.message || 'AI lỗi, vui lòng thử lại.'); }
    finally { setAiBusy(false); }
  };

  const uploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { setAiError('Chỉ chấp nhận file ảnh.'); return; }
    setImgBusy(true); setAiError('');
    try { onChange({ image_url: await listeningLevelService.uploadFile(teacherId, file, 'map') }); }
    catch (err) { setAiError('Upload ảnh thất bại: ' + (err.message || '')); }
    finally { setImgBusy(false); }
  };

  return (
    <div style={box}>
      <div style={{ ...row, justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 10 }}>
        <div>
          <span className="t-badge t-badge-lav" style={{ marginRight: 6 }}>{type.label}</span>
          <b style={{ fontSize: 13.5 }}>{type.vi}</b>
          <span style={{ fontSize: 12, color: 'var(--t-muted)', marginLeft: 8 }}>{groupRange(groups, gi)}</span>
        </div>
        <div style={row}>
          <button type="button" className="t-btn t-btn-sm" onClick={() => onMove(-1)} aria-label="Đưa lên">▲</button>
          <button type="button" className="t-btn t-btn-sm" onClick={() => onMove(1)} aria-label="Đưa xuống">▼</button>
          <button type="button" className="t-btn t-btn-sm t-btn-danger" onClick={onRemove} aria-label="Xoá dạng bài">Xoá</button>
        </div>
      </div>

      <div className="t-field-row">
        {kind === 'gap' && (
          <div className="t-field">
            <label>Giới hạn từ</label>
            <select value={g.word_limit} onChange={e => onChange({ word_limit: e.target.value })}>
              {WORD_LIMITS.map(w => <option key={w} value={w}>{w}</option>)}
            </select>
          </div>
        )}
        {kind === 'multi' && (
          <div className="t-field">
            <label>Số đáp án cần chọn</label>
            <select value={g.pick} onChange={e => onChange({ pick: Number(e.target.value) })}>
              <option value={2}>2 đáp án (tính 2 câu)</option>
              <option value={3}>3 đáp án (tính 3 câu)</option>
            </select>
          </div>
        )}
        {kind === 'gap' && g.type !== 'short_answer' && g.type !== 'sentence_completion' && (
          <div className="t-field">
            <label>Tiêu đề {g.type === 'form_completion' ? 'form' : g.type === 'table_completion' ? 'bảng' : 'ghi chú'} (tuỳ chọn)</label>
            <input type="text" value={g.title || ''} onChange={e => onChange({ title: e.target.value })} placeholder="VD: HOTEL BOOKING FORM" />
          </div>
        )}
      </div>

      <div className="t-field">
        <label>Đề bài (instruction)</label>
        <textarea rows={2} value={g.instruction} onChange={e => onChange({ instruction: e.target.value, _autoInstr: false })} />
      </div>

      {g.type === 'table_completion' && (
        <div className="t-field">
          <label>Tiêu đề các cột (ngăn cách bằng |)</label>
          <input type="text" value={g.table_headers || ''} onChange={e => onChange({ table_headers: e.target.value })} />
        </div>
      )}

      {g.type === 'map_labelling' && (
        <div className="t-field">
          <label>Hình bản đồ / sơ đồ (có đánh chữ A, B, C... trên hình) *</label>
          <input type="file" accept="image/*" onChange={uploadImage} disabled={imgBusy} />
          {imgBusy && <small style={small}>Đang upload...</small>}
          {g.image_url && <img src={g.image_url} alt="Bản đồ đã upload" style={{ maxWidth: '100%', maxHeight: 220, marginTop: 8, borderRadius: 8, border: '1px solid var(--t-border)' }} />}
        </div>
      )}

      {kind === 'match' && (
        <div className="t-field">
          <label>{g.type === 'map_labelling' ? 'Các chữ cái trên hình (tên địa điểm có thể bỏ trống)' : 'Danh sách lựa chọn'}</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(g.options || []).map((o, oi) => (
              <div key={oi} style={row}>
                <b style={{ width: 22, textAlign: 'center', color: 'var(--t-lav-600)' }}>{LETTERS[oi]}</b>
                <input style={input} value={o.text} placeholder={g.type === 'map_labelling' ? '(tuỳ chọn)' : 'VD: is too expensive'}
                  onChange={e => onChange({ options: g.options.map((x, i) => (i === oi ? { key: LETTERS[i], text: e.target.value } : x)) })} />
                <button type="button" className="t-btn t-btn-sm" aria-label={`Xoá lựa chọn ${LETTERS[oi]}`}
                  onClick={() => onChange({ options: g.options.filter((_, i) => i !== oi).map((x, i) => ({ key: LETTERS[i], text: x.text })) })}>✕</button>
              </div>
            ))}
          </div>
          {(g.options || []).length < 10 && (
            <button type="button" className="t-btn t-btn-sm" style={{ marginTop: 6 }}
              onClick={() => onChange({ options: [...(g.options || []), { key: LETTERS[(g.options || []).length], text: '' }] })}>+ Thêm lựa chọn</button>
          )}
        </div>
      )}

      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--t-muted)', margin: '4px 0 6px' }}>Câu hỏi</label>
      {kind === 'gap' && (
        <small style={{ ...small, marginTop: -2, marginBottom: 8 }}>
          {g.type === 'short_answer' ? 'Nhập câu hỏi, đáp án ở ô bên phải.' : 'Dùng ___ (3 dấu gạch dưới) đánh dấu chỗ trống.'}
          {' '}Nhiều đáp án đúng: <code>7 pm/7.00 pm</code> · từ tuỳ chọn: <code>(the) park</code>
        </small>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {g.questions.map((q, qi) => (
          <div key={qi} style={{ background: '#fff', border: '1px solid var(--t-border)', borderRadius: 10, padding: 10 }}>
            <div style={{ ...row, flexWrap: 'wrap' }}>
              <b style={{ fontSize: 12.5, minWidth: 22, color: 'var(--t-rose)' }}>{qi + 1}.</b>
              <input style={{ ...input, flex: '3 1 220px' }} value={q.prompt} placeholder={PLACEHOLDERS[g.type]}
                aria-label={`Nội dung câu ${qi + 1}`} onChange={e => setQ(qi, { prompt: e.target.value })} />
              {kind === 'gap' && (
                <input style={{ ...input, flex: '1 1 140px', borderColor: '#A7D9BF', background: '#F4FBF7' }} value={q.answer}
                  placeholder="Đáp án" aria-label={`Đáp án câu ${qi + 1}`} onChange={e => setQ(qi, { answer: e.target.value })} />
              )}
              {kind === 'match' && (
                <select style={{ ...input, flex: '0 0 110px', borderColor: '#A7D9BF', background: '#F4FBF7' }} value={q.answer}
                  aria-label={`Đáp án câu ${qi + 1}`} onChange={e => setQ(qi, { answer: e.target.value })}>
                  <option value="">Đáp án</option>
                  {letters.map(l => <option key={l} value={l}>{l}</option>)}
                </select>
              )}
              <button type="button" className="t-btn t-btn-sm" aria-label={`Xoá câu ${qi + 1}`}
                onClick={() => onChange({ questions: g.questions.filter((_, i) => i !== qi) })}>✕</button>
            </div>

            {(kind === 'mcq' || kind === 'multi') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8, paddingLeft: 30 }}>
                {q.options.map((opt, oi) => {
                  const L = LETTERS[oi];
                  const chosen = String(q.answer || '').split(',').map(s => s.trim()).filter(Boolean);
                  const isRight = chosen.includes(L);
                  const toggle = () => {
                    if (kind === 'mcq') return setQ(qi, { answer: L });
                    const set = new Set(chosen);
                    if (set.has(L)) set.delete(L); else set.add(L);
                    setQ(qi, { answer: [...set].sort().join(',') });
                  };
                  return (
                    <div key={oi} style={row}>
                      <label style={{ ...row, gap: 4, fontSize: 12.5, fontWeight: 700, color: isRight ? 'var(--t-mint-600)' : 'var(--t-muted)', cursor: 'pointer', minWidth: 44 }}>
                        <input type={kind === 'mcq' ? 'radio' : 'checkbox'} name={`ans-${gi}-${qi}`} checked={isRight} onChange={toggle}
                          aria-label={`${L} là đáp án đúng`} />
                        {L}
                      </label>
                      <input style={{ ...input, ...(isRight ? { borderColor: '#A7D9BF', background: '#F4FBF7' } : {}) }} value={opt}
                        placeholder={`Phương án ${L}`} aria-label={`Phương án ${L} câu ${qi + 1}`}
                        onChange={e => setQ(qi, { options: q.options.map((x, i) => (i === oi ? e.target.value : x)) })} />
                    </div>
                  );
                })}
                <div style={row}>
                  {q.options.length < (kind === 'multi' ? 7 : 4) && (
                    <button type="button" className="t-btn t-btn-sm" onClick={() => setQ(qi, { options: [...q.options, ''] })}>+ Phương án</button>
                  )}
                  {q.options.length > (kind === 'multi' ? 3 : 2) && (
                    <button type="button" className="t-btn t-btn-sm" onClick={() => setQ(qi, { options: q.options.slice(0, -1), answer: '' })}>− Bớt phương án</button>
                  )}
                  <span style={{ fontSize: 11.5, color: 'var(--t-muted)' }}>
                    {kind === 'mcq' ? 'Tích vào đáp án đúng' : `Tích đúng ${g.pick || 2} đáp án`}
                  </span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div style={{ ...row, flexWrap: 'wrap', marginTop: 10 }}>
        <button type="button" className="t-btn t-btn-sm" onClick={() => onChange({ questions: [...g.questions, newQuestion(kind)] })}>+ Thêm câu</button>
        {g.type !== 'map_labelling' && (
          <>
            <span style={{ flex: 1 }} />
            <label style={{ fontSize: 12, color: 'var(--t-muted)' }} htmlFor={`ai-n-${gi}`}>Số câu</label>
            <input id={`ai-n-${gi}`} type="number" min={1} max={10} value={aiCount}
              onChange={e => setAiCount(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} style={{ ...input, flex: '0 0 60px' }} />
            <button type="button" className="t-btn t-btn-sm" disabled={aiBusy || !transcript?.trim()} onClick={runAI}
              title={transcript?.trim() ? '' : 'Nhập transcript trước'} style={{ background: 'var(--t-lav-50)', color: 'var(--t-lav-600)' }}>
              {aiBusy ? '⏳ AI đang soạn...' : '✨ AI soạn câu hỏi từ transcript'}
            </button>
          </>
        )}
      </div>
      {aiError && <div className="t-error" style={{ marginTop: 8 }}>⚠️ {aiError}</div>}
    </div>
  );
}
