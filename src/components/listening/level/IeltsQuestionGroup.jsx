// src/components/listening/level/IeltsQuestionGroup.jsx
// Hiển thị 1 nhóm câu hỏi IELTS cho học sinh (làm bài) hoặc xem lại sau khi chấm.
// Không hiển thị tên dạng bài — học sinh chỉ thấy đề như thi thật.
import { Fragment } from 'react';
import { LETTERS } from '@/constants/listeningLevels';
import { groupRange, kindOf, marksOf, numberQuestions } from '@/utils/listeningGrading';
import './listeningLevel.css';

const BLANK_RE = /_{3,}/;

function Instruction({ text }) {
  const parts = String(text || '').split(/([A-Z]{2,}(?:[A-Z/,–\- ]*[A-Z])?)/g);
  return (
    <p className="ll-instruction">
      {parts.map((p, i) => (/^[A-Z]{2,}/.test(p) ? <strong key={i}>{p}</strong> : <Fragment key={i}>{p}</Fragment>))}
    </p>
  );
}

function Gap({ id, label, value, onChange, item, disabled, showKey }) {
  const state = item ? (item.isCorrect ? 'ok' : 'bad') : '';
  return (
    <span className={`ll-gap ${state}`}>
      <span className="ll-num" aria-hidden="true">{label}</span>
      <input
        id={id}
        type="text"
        value={value || ''}
        onChange={e => onChange(e.target.value)}
        disabled={disabled}
        aria-label={`Câu ${label}`}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      {item && !item.isCorrect && showKey && <span className="ll-key">✓ {String(item.answer).split('/')[0]}</span>}
    </span>
  );
}

function GapPrompt({ prompt, ...gapProps }) {
  const [before, ...rest] = String(prompt || '').split(BLANK_RE);
  if (!rest.length) return <>{before} <Gap {...gapProps} /></>;
  return <>{before}<Gap {...gapProps} />{rest.join(' ___ ')}</>;
}

// review: kết quả chấm theo key · showKey=false → chỉ đánh dấu đúng/sai, không lộ đáp án (dùng khi chưa đạt)
export default function IeltsQuestionGroup({ groups, groupIdx, answers = {}, onChange = () => {}, review = null, showKey = true, idPrefix = 'll' }) {
  const group = groups[groupIdx];
  const kind = kindOf(group);
  const nums = numberQuestions(groups).filter(n => n.groupIdx === groupIdx);
  const disabled = !!review;
  const options = (group.options || []).map((o, i) => ({ key: o.key || LETTERS[i], text: o.text || '' }));

  const gapProps = (n) => ({
    id: `${idPrefix}-${n.key}`,
    label: n.label,
    value: answers[n.key],
    onChange: v => onChange(n.key, v),
    item: review?.[n.key],
    disabled,
    showKey,
  });

  const renderGapGroup = () => {
    const qs = group.questions || [];
    if (group.type === 'table_completion') {
      const headers = String(group.table_headers || '').split('|').map(h => h.trim()).filter(Boolean);
      return (
        <div className="ll-table-wrap">
          <table className="ll-table">
            {headers.length > 0 && <thead><tr>{headers.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>}
            <tbody>
              {qs.map((q, qi) => {
                const n = nums[qi];
                const cells = String(q.prompt || '').split('|').map(c => c.trim());
                let used = false;
                return (
                  <tr key={qi}>
                    {cells.map((c, ci) => {
                      if (!used && BLANK_RE.test(c)) { used = true; return <td key={ci}><GapPrompt prompt={c} {...gapProps(n)} /></td>; }
                      return <td key={ci}>{c}</td>;
                    })}
                    {!used && <td><Gap {...gapProps(n)} /></td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }
    if (group.type === 'short_answer') {
      return (
        <div className="ll-sentences">
          {qs.map((q, qi) => (
            <div className="ll-q" key={qi}>
              <p className="ll-q-prompt">{q.prompt}</p>
              <Gap {...gapProps(nums[qi])} />
            </div>
          ))}
        </div>
      );
    }
    const boxed = group.type === 'form_completion' || group.type === 'note_completion';
    return (
      <div className={boxed ? `ll-form ${group.type === 'note_completion' ? 'll-notes' : ''}` : 'll-sentences'}>
        {qs.map((q, qi) => (
          <div className="ll-line" key={qi}><GapPrompt prompt={q.prompt} {...gapProps(nums[qi])} /></div>
        ))}
      </div>
    );
  };

  const renderChoice = () => (group.questions || []).map((q, qi) => {
    const n = nums[qi];
    const item = review?.[n.key];
    const multi = kind === 'multi';
    const max = marksOf(group);
    const value = answers[n.key];
    const picked = multi ? (Array.isArray(value) ? value : []) : value;
    const rightSet = new Set(String(q.answer || '').toUpperCase().split(/[,\s]+/).filter(Boolean));

    const choose = (letter) => {
      if (disabled) return;
      if (!multi) return onChange(n.key, letter);
      const set = new Set(picked);
      if (set.has(letter)) set.delete(letter);
      else if (set.size < max) set.add(letter);
      onChange(n.key, [...set].sort());
    };

    return (
      <div className="ll-q" key={qi} role="group" aria-label={`Câu ${n.label}`}>
        <p className="ll-q-prompt"><span className="ll-num">{n.label}</span>{q.prompt}</p>
        <div className="ll-options">
          {(q.options || []).filter(o => String(o).trim()).map((opt, oi) => {
            const L = LETTERS[oi];
            const isSel = multi ? picked.includes(L) : picked === L;
            let cls = isSel ? 'sel' : '';
            if (item) cls = showKey ? (rightSet.has(L) ? 'ok' : isSel ? 'bad' : '') : (isSel ? (rightSet.has(L) ? 'ok' : 'bad') : '');
            return (
              <button type="button" key={oi} className={`ll-option ${cls}`} onClick={() => choose(L)}
                disabled={disabled} aria-pressed={isSel}>
                <span className="ll-letter">{L}</span><span>{opt}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  });

  const renderMatch = () => (
    <>
      {group.type === 'map_labelling' && group.image_url && (
        <img className="ll-map" src={group.image_url} alt="Bản đồ / sơ đồ của bài nghe" />
      )}
      {options.some(o => o.text) && (
        <div className="ll-match-box">
          <ul>{options.map(o => <li key={o.key}><b>{o.key}</b>{o.text}</li>)}</ul>
        </div>
      )}
      {(group.questions || []).map((q, qi) => {
        const n = nums[qi];
        const item = review?.[n.key];
        const val = answers[n.key];
        const right = String(q.answer || '').trim().toUpperCase();
        return (
          <div className="ll-match-row" key={qi} role="group" aria-label={`Câu ${n.label}`}>
            <p className="ll-q-prompt"><span className="ll-num">{n.label}</span>{q.prompt}</p>
            <div className="ll-pills">
              {options.map(o => {
                let cls = val === o.key ? 'sel' : '';
                if (item) cls = showKey ? (o.key === right ? 'ok' : val === o.key ? 'bad' : '') : (val === o.key ? (o.key === right ? 'ok' : 'bad') : '');
                return (
                  <button type="button" key={o.key} className={`ll-pill ${cls}`} disabled={disabled}
                    onClick={() => onChange(n.key, val === o.key ? '' : o.key)} aria-pressed={val === o.key}
                    aria-label={`Câu ${n.label}: ${o.key}`}>
                    {o.key}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );

  return (
    <section className="ll-card" aria-labelledby={`${idPrefix}-g${groupIdx}`}>
      <h3 className="ll-group-head" id={`${idPrefix}-g${groupIdx}`}>{groupRange(groups, groupIdx)}</h3>
      <Instruction text={group.instruction} />
      {group.title && kind === 'gap' && <p className="ll-group-title">{group.title}</p>}
      {kind === 'gap' ? renderGapGroup() : kind === 'match' ? renderMatch() : renderChoice()}
    </section>
  );
}
