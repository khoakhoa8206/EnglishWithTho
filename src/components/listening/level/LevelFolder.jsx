// src/components/listening/level/LevelFolder.jsx
// Thẻ trình độ dạng folder pastel có nơ ruy băng
import './listeningLevel.css';

export function Bow({ color = '#5E8796', className = 'll-folder-bow' }) {
  return (
    <svg className={className} viewBox="0 0 60 54" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M30 18c-6-9-19-14-22-7s9 11 22 7z" />
      <path d="M30 18c6-9 19-14 22-7s-9 11-22 7z" />
      <circle cx="30" cy="18" r="2.6" fill={color} stroke="none" />
      <path d="M29 20c-3 9-9 18-15 26" />
      <path d="M31 20c4 8 7 17 15 28" />
    </svg>
  );
}

export const levelStyle = (lv) => ({ '--tab': lv.tab, '--body': lv.body, '--ink': lv.ink });

export default function LevelFolder({ level, info, onOpen, busy }) {
  const total = info?.total ?? 0;
  const passed = info?.passed ?? 0;
  const empty = total === 0;
  const pct = total ? Math.round((passed / total) * 100) : 0;

  return (
    <button
      type="button"
      className={`ll-folder ${empty ? 'll-folder-empty' : ''}`}
      style={levelStyle(level)}
      onClick={() => !empty && !busy && onOpen(level.code)}
      aria-disabled={empty}
      aria-label={`Trình độ ${level.code} ${level.name}. ${empty ? 'Chưa có bài.' : `Đã đạt ${passed} trên ${total} bài.`}`}
    >
      <span className="ll-folder-tab" />
      <span className="ll-folder-back" />
      <Bow color={level.bow} />
      <span className={`ll-folder-front ${level.grid ? 'grid' : ''}`}>
        <span className="ll-folder-code">{level.code}</span>
        <span className="ll-folder-name">{level.name}</span>
        <span className="ll-folder-vi">{level.vi}</span>

        {info?.status === 'in_progress' && <span className="ll-chip ll-chip-info" style={{ marginTop: 10, alignSelf: 'flex-start' }}>⏳ Đang làm dở</span>}
        {info?.status === 'retry' && <span className="ll-chip ll-chip-warn" style={{ marginTop: 10, alignSelf: 'flex-start' }}>↻ Cần làm lại để qua bài</span>}

        <span className="ll-folder-progress">
          <span className="ll-folder-bar"><span style={{ width: `${pct}%` }} /></span>
          <span className="ll-folder-meta">
            <span>{empty ? 'Chưa có bài' : `Đã qua ${passed}/${total} bài`}</span>
            {info?.attempts > 0 && <span>{info.attempts} lượt</span>}
          </span>
          <span className="ll-folder-cta">
            {empty ? 'Sắp có bài' : info?.status === 'in_progress' ? '▶ Tiếp tục bài' : info?.status === 'retry' ? '↻ Làm lại bài' : '🎲 Nhận bài ngẫu nhiên'}
          </span>
        </span>
      </span>
    </button>
  );
}
