// src/utils/listeningGrading.js
// Đánh số câu + chấm điểm cho bài Listening dạng IELTS (dùng chung teacher/student)
import { IELTS_TYPE_MAP, PASS_PERCENT } from '@/constants/listeningLevels';

export const kindOf = (group) => IELTS_TYPE_MAP[group?.type]?.kind || 'gap';

/** Số điểm (số câu IELTS) mà 1 câu hỏi chiếm. Dạng chọn 2 đáp án = 2 câu. */
export const marksOf = (group) => (kindOf(group) === 'multi' ? Math.max(1, Number(group.pick) || 2) : 1);

/**
 * Gắn số thứ tự IELTS cho từng câu: [{ key, groupIdx, qIdx, start, end, label }]
 * key = "g-q" dùng làm khoá cho answers.
 */
export function numberQuestions(groups = []) {
  const out = [];
  let n = 1;
  groups.forEach((g, gi) => {
    (g.questions || []).forEach((q, qi) => {
      const m = marksOf(g);
      out.push({ key: `${gi}-${qi}`, groupIdx: gi, qIdx: qi, start: n, end: n + m - 1, label: m > 1 ? `${n}–${n + m - 1}` : `${n}` });
      n += m;
    });
  });
  return out;
}

export function countMarks(groups = []) {
  return groups.reduce((s, g) => s + (g.questions || []).length * marksOf(g), 0);
}

/** Khoảng câu của 1 nhóm, VD "Questions 1–5" */
export function groupRange(groups, groupIdx) {
  const nums = numberQuestions(groups).filter(x => x.groupIdx === groupIdx);
  if (!nums.length) return '';
  const a = nums[0].start, b = nums[nums.length - 1].end;
  return a === b ? `Question ${a}` : `Questions ${a}–${b}`;
}

// ─── Chuẩn hoá đáp án điền từ ────────────────────────────────────────────────
export function normalizeText(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[$£€]/g, '')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')      // 1,500 → 1500
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'(]+|["'.,;:!?)]+$/g, '')   // dấu câu ở hai đầu
    .trim();
}

/** "(the) library / city library" → ['the library','library','city library'] */
export function expandAnswer(answer) {
  const variants = new Set();
  String(answer ?? '')
    .split('/')
    .map(a => a.trim())
    .filter(Boolean)
    .forEach(alt => {
      let forms = [alt];
      const re = /\(([^)]+)\)/;
      let guard = 0;
      while (forms.some(f => re.test(f)) && guard++ < 6) {
        forms = forms.flatMap(f => (re.test(f) ? [f.replace(re, '$1'), f.replace(re, '')] : [f]));
      }
      forms.forEach(f => variants.add(normalizeText(f)));
    });
  variants.delete('');
  return [...variants];
}

export const isGapCorrect = (student, answer) => {
  const s = normalizeText(student);
  return !!s && expandAnswer(answer).includes(s);
};

const letterSet = (v) => new Set(
  (Array.isArray(v) ? v : String(v ?? '').split(/[,\s]+/))
    .map(x => String(x).trim().toUpperCase())
    .filter(Boolean)
);

/**
 * Chấm 1 bài.
 * answers: { [key]: string | string[] }
 * return { correct, total, score, passed, items: [{ key, label, marks, earned, student, answer, isCorrect }] }
 */
export function gradeTest(groups = [], answers = {}) {
  const items = [];
  let correct = 0;
  numberQuestions(groups).forEach(({ key, groupIdx, qIdx, label }) => {
    const g = groups[groupIdx];
    const q = g.questions[qIdx];
    const kind = kindOf(g);
    const student = answers[key];
    const marks = marksOf(g);
    let earned = 0;

    if (kind === 'gap') {
      earned = isGapCorrect(student, q.answer) ? 1 : 0;
    } else if (kind === 'multi') {
      const right = letterSet(q.answer);
      const picked = [...letterSet(student)].slice(0, marks);
      earned = Math.min(marks, picked.filter(l => right.has(l)).length);
    } else {
      earned = String(student ?? '').trim().toUpperCase() === String(q.answer ?? '').trim().toUpperCase() && !!student ? 1 : 0;
    }

    correct += earned;
    items.push({ key, label, marks, earned, student, answer: q.answer, isCorrect: earned === marks });
  });

  const total = countMarks(groups);
  const score = total ? Math.round((correct / total) * 10000) / 100 : 0;
  return { correct, total, score, passed: score >= PASS_PERCENT, items };
}

/** Kiểm tra dữ liệu 1 bài trước khi lưu (phía giáo viên). Trả về danh sách lỗi (tiếng Việt). */
export function validateTest(test) {
  const errs = [];
  if (!test.title?.trim()) errs.push('Chưa nhập tên bài.');
  if (!test.level) errs.push('Chưa chọn trình độ.');
  if (!test.audio_url?.trim() && !test.transcript?.trim()) errs.push('Cần file audio hoặc transcript (để máy đọc).');
  const groups = test.question_groups || [];
  if (!groups.length) errs.push('Cần ít nhất 1 dạng bài.');
  groups.forEach((g, gi) => {
    const tag = `Dạng bài ${gi + 1}`;
    const kind = kindOf(g);
    if (!(g.questions || []).length) errs.push(`${tag}: chưa có câu hỏi.`);
    if (kind === 'match' && (g.options || []).filter(o => o.text?.trim() || g.type === 'map_labelling').length < 2)
      errs.push(`${tag}: cần ít nhất 2 lựa chọn (A, B...).`);
    if (g.type === 'map_labelling' && !g.image_url) errs.push(`${tag}: chưa có hình bản đồ / sơ đồ.`);
    (g.questions || []).forEach((q, qi) => {
      const qt = `${tag}, câu ${qi + 1}`;
      if (!q.prompt?.trim()) errs.push(`${qt}: chưa có nội dung câu hỏi.`);
      if (!String(q.answer ?? '').trim()) errs.push(`${qt}: chưa có đáp án.`);
      if (kind === 'mcq' || kind === 'multi') {
        const opts = (q.options || []).filter(o => o?.trim());
        if (opts.length < (kind === 'multi' ? 3 : 2)) errs.push(`${qt}: chưa đủ phương án.`);
      }
      if (kind === 'multi' && letterSet(q.answer).size !== marksOf(g))
        errs.push(`${qt}: cần đúng ${marksOf(g)} đáp án (VD: A,C).`);
    });
  });
  return errs;
}
