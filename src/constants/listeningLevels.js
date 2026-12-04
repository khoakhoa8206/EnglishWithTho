// src/constants/listeningLevels.js
// Listening theo trình độ — cấu hình trình độ + các dạng bài IELTS

export const PASS_PERCENT = 80;

export const LISTENING_LEVELS = [
  { code: 'A1', name: 'Beginner',           vi: 'Mới bắt đầu',  tab: '#A9C4CF', body: '#FBF5E6', ink: '#4F6F7C', bow: '#5E8796', grid: false },
  { code: 'A2', name: 'Elementary',         vi: 'Sơ cấp',       tab: '#F2D98C', body: '#FFF7DA', ink: '#8A6A1E', bow: '#C98A3A', grid: true  },
  { code: 'B1', name: 'Intermediate',       vi: 'Trung cấp',    tab: '#C9CC93', body: '#EEF0E2', ink: '#5D6634', bow: '#4E5B35', grid: false },
  { code: 'B2', name: 'Upper-Intermediate', vi: 'Trung cao cấp', tab: '#EE9B9A', body: '#FBDDDC', ink: '#9A4646', bow: '#C25A5A', grid: true  },
];

export const LEVEL_MAP = Object.fromEntries(LISTENING_LEVELS.map(l => [l.code, l]));

// Giới hạn từ (IELTS wording)
export const WORD_LIMITS = [
  'ONE WORD ONLY',
  'ONE WORD AND/OR A NUMBER',
  'NO MORE THAN TWO WORDS',
  'NO MORE THAN TWO WORDS AND/OR A NUMBER',
  'NO MORE THAN THREE WORDS',
  'NO MORE THAN THREE WORDS AND/OR A NUMBER',
];

// Các dạng bài IELTS Listening.
// `kind` quyết định cách hiển thị/chấm: gap = điền từ, mcq = trắc nghiệm 1 đáp án,
// multi = chọn nhiều đáp án, match = ghép chữ cái (A, B, C...).
// Tên dạng bài CHỈ hiển thị ở phía giáo viên.
export const IELTS_TYPES = [
  { value: 'form_completion',     label: 'Form completion',              vi: 'Điền vào form',              kind: 'gap',
    defaultInstruction: (w) => `Complete the form below.\nWrite ${w} for each answer.` },
  { value: 'note_completion',     label: 'Note completion',              vi: 'Điền vào ghi chú',           kind: 'gap',
    defaultInstruction: (w) => `Complete the notes below.\nWrite ${w} for each answer.` },
  { value: 'table_completion',    label: 'Table completion',             vi: 'Điền vào bảng',              kind: 'gap',
    defaultInstruction: (w) => `Complete the table below.\nWrite ${w} for each answer.` },
  { value: 'sentence_completion', label: 'Sentence completion',          vi: 'Hoàn thành câu',             kind: 'gap',
    defaultInstruction: (w) => `Complete the sentences below.\nWrite ${w} for each answer.` },
  { value: 'short_answer',        label: 'Short-answer questions',       vi: 'Trả lời ngắn',               kind: 'gap',
    defaultInstruction: (w) => `Answer the questions below.\nWrite ${w} for each answer.` },
  { value: 'mcq_single',          label: 'Multiple choice (1 answer)',   vi: 'Trắc nghiệm 1 đáp án',       kind: 'mcq',
    defaultInstruction: () => 'Choose the correct letter, A, B or C.' },
  { value: 'mcq_multi',           label: 'Multiple choice (2 answers)',  vi: 'Trắc nghiệm chọn 2 đáp án',  kind: 'multi',
    defaultInstruction: () => 'Choose TWO letters, A–E.' },
  { value: 'matching',            label: 'Matching',                     vi: 'Nối thông tin',              kind: 'match',
    defaultInstruction: () => 'What does the speaker say about each of the following?\nChoose the correct letter next to each question.' },
  { value: 'map_labelling',       label: 'Plan / Map / Diagram labelling', vi: 'Điền nhãn bản đồ / sơ đồ', kind: 'match',
    defaultInstruction: () => 'Label the map below.\nChoose the correct letter next to each question.' },
];

export const IELTS_TYPE_MAP = Object.fromEntries(IELTS_TYPES.map(t => [t.value, t]));

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

// Ký hiệu chỗ trống trong câu hỏi dạng điền từ
export const BLANK_TOKEN = '___';
