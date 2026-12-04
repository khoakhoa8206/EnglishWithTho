// src/services/listeningLevelService.js
// Listening theo trình độ (A1–B2): ngân hàng bài IELTS + lượt làm bài của học sinh
import { supabase } from '../lib/supabase';
import { streakService } from '@/services/ai/streakService';
import { LISTENING_LEVELS } from '@/constants/listeningLevels';
import { countMarks, gradeTest } from '@/utils/listeningGrading';

const TEST_COLS = 'id, teacher_id, level, title, audio_url, transcript, question_groups, total_questions, published, created_at, updated_at';

function parseGroups(raw) {
  if (Array.isArray(raw)) return raw;
  try { return JSON.parse(raw) || []; } catch { return []; }
}
const mapTest = (row) => row && ({ ...row, question_groups: parseGroups(row.question_groups) });

export const listeningLevelService = {
  // ─── TEACHER ───────────────────────────────────────────────────────────────

  /** Bài của giáo viên + bài mẫu (teacher_id null), kèm thống kê lượt làm */
  async listTests(teacherId) {
    const { data, error } = await supabase
      .from('listening_level_tests')
      .select(TEST_COLS)
      .or(`teacher_id.eq.${teacherId},teacher_id.is.null`)
      .order('created_at', { ascending: false });
    if (error) throw error;
    const tests = (data || []).map(mapTest);
    if (!tests.length) return [];

    const { data: atts } = await supabase
      .from('listening_level_attempts')
      .select('test_id, passed, completed_at')
      .in('test_id', tests.map(t => t.id))
      .not('completed_at', 'is', null);
    const stats = {};
    (atts || []).forEach(a => {
      const s = (stats[a.test_id] ||= { attempts: 0, passed: 0 });
      s.attempts += 1;
      if (a.passed) s.passed += 1;
    });
    return tests.map(t => ({ ...t, stats: stats[t.id] || { attempts: 0, passed: 0 } }));
  },

  async saveTest(teacherId, test) {
    const payload = {
      level:           test.level,
      title:           test.title.trim(),
      audio_url:       test.audio_url?.trim() || null,
      transcript:      test.transcript?.trim() || null,
      question_groups: test.question_groups,
      total_questions: countMarks(test.question_groups),
      published:       !!test.published,
      updated_at:      new Date().toISOString(),
    };
    const query = test.id
      ? supabase.from('listening_level_tests').update(payload).eq('id', test.id)
      : supabase.from('listening_level_tests').insert([{ ...payload, teacher_id: teacherId }]);
    const { data, error } = await query.select(TEST_COLS).single();
    if (error) throw error;
    return mapTest(data);
  },

  async setPublished(id, published) {
    const { error } = await supabase
      .from('listening_level_tests')
      .update({ published, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;
  },

  async deleteTest(id) {
    const { error } = await supabase.from('listening_level_tests').delete().eq('id', id);
    if (error) throw error;
  },

  /** Upload audio / hình bản đồ vào bucket materials */
  async uploadFile(teacherId, file, kind = 'audio') {
    const ext  = (file.name.split('.').pop() || 'bin').toLowerCase();
    const path = `listening-levels/${teacherId}/${kind}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('materials').upload(path, file);
    if (error) throw error;
    return supabase.storage.from('materials').getPublicUrl(path).data.publicUrl;
  },

  /** Kết quả học sinh (lượt đã hoàn thành), mới nhất trước */
  async getResults(testIds) {
    if (!testIds?.length) return [];
    const { data, error } = await supabase
      .from('listening_level_attempts')
      .select('id, test_id, level, score, correct_count, total_questions, duration_seconds, passed, completed_at, student:profiles!student_id(full_name)')
      .in('test_id', testIds)
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .limit(300);
    if (error) throw error;
    return data || [];
  },

  // ─── STUDENT ───────────────────────────────────────────────────────────────

  /** Tổng quan 4 trình độ: số bài, số bài đã đạt, trạng thái đang làm / chưa đạt */
  async getLevelOverview(studentId) {
    const [{ data: tests, error: tErr }, { data: atts, error: aErr }] = await Promise.all([
      supabase.from('listening_level_tests').select('id, level').eq('published', true),
      supabase.from('listening_level_attempts')
        .select('test_id, level, passed, completed_at, started_at')
        .eq('student_id', studentId)
        .order('started_at', { ascending: false }),
    ]);
    if (tErr) throw tErr;
    if (aErr) throw aErr;

    const liveIds = new Set((tests || []).map(t => t.id));
    return LISTENING_LEVELS.map(({ code }) => {
      const levelTests = (tests || []).filter(t => t.level === code);
      const mine = (atts || []).filter(a => a.level === code && liveIds.has(a.test_id));
      const passedIds = new Set(mine.filter(a => a.passed).map(a => a.test_id));
      const open = mine.find(a => !a.completed_at);
      const lastDone = mine.find(a => a.completed_at);
      let status = 'new';
      if (open) status = 'in_progress';
      else if (lastDone && !lastDone.passed) status = 'retry';
      return {
        level: code,
        total: levelTests.length,
        passed: passedIds.size,
        attempts: mine.filter(a => a.completed_at).length,
        status,
      };
    });
  },

  /**
   * Học sinh nhấn 1 trình độ → nhận bài.
   *  1) Đang có lượt làm dở  → tiếp tục đúng bài đó
   *  2) Lượt gần nhất chưa đạt → phải làm lại đúng bài đó
   *  3) Ngược lại → chọn NGẪU NHIÊN 1 bài (ưu tiên bài chưa đạt, tránh lặp bài vừa làm)
   * return { attempt, test, mode: 'resume' | 'retry' | 'new' }
   */
  async startLevel(studentId, level) {
    const { data: tests, error: tErr } = await supabase
      .from('listening_level_tests')
      .select(TEST_COLS)
      .eq('level', level)
      .eq('published', true);
    if (tErr) throw tErr;
    const pool = (tests || []).map(mapTest);
    if (!pool.length) return { attempt: null, test: null, mode: 'empty' };
    const byId = Object.fromEntries(pool.map(t => [t.id, t]));

    const { data: atts, error: aErr } = await supabase
      .from('listening_level_attempts')
      .select('id, test_id, passed, completed_at, started_at')
      .eq('student_id', studentId)
      .eq('level', level)
      .order('started_at', { ascending: false })
      .limit(200);
    if (aErr) throw aErr;
    const history = atts || [];

    // 1) Lượt làm dở
    const open = history.find(a => !a.completed_at);
    if (open && byId[open.test_id]) return { attempt: open, test: byId[open.test_id], mode: 'resume' };
    if (open) await supabase.from('listening_level_attempts').delete().eq('id', open.id); // bài đã bị ẩn/xoá

    // 2) Chưa đạt → làm lại cùng bài
    const lastDone = history.find(a => a.completed_at);
    let test = null;
    let mode = 'new';
    if (lastDone && !lastDone.passed && byId[lastDone.test_id]) {
      test = byId[lastDone.test_id];
      mode = 'retry';
    } else {
      // 3) Ngẫu nhiên
      const passedIds = new Set(history.filter(a => a.passed).map(a => a.test_id));
      let candidates = pool.filter(t => !passedIds.has(t.id));
      if (!candidates.length) candidates = pool;
      if (candidates.length > 1 && lastDone) candidates = candidates.filter(t => t.id !== lastDone.test_id);
      test = candidates[Math.floor(Math.random() * candidates.length)];
    }

    const { data: attempt, error: insErr } = await supabase
      .from('listening_level_attempts')
      .insert([{ test_id: test.id, student_id: studentId, level, total_questions: test.total_questions }])
      .select('id, test_id, passed, completed_at, started_at')
      .single();
    if (insErr) throw insErr;
    return { attempt, test, mode };
  },

  /** Nhấn "Hoàn thành bài tập" → chấm, lưu, cập nhật streak */
  async submitAttempt({ attempt, test, studentId, answers }) {
    const result = gradeTest(test.question_groups, answers);
    const startedAt = new Date(attempt.started_at);
    const completedAt = new Date();
    const duration = Math.max(1, Math.round((completedAt - startedAt) / 1000));

    const { data, error } = await supabase
      .from('listening_level_attempts')
      .update({
        completed_at:     completedAt.toISOString(),
        score:            result.score,
        correct_count:    result.correct,
        total_questions:  result.total,
        duration_seconds: duration,
        passed:           result.passed,
        answers,
      })
      .eq('id', attempt.id)
      .eq('student_id', studentId)
      .select('id')
      .single();
    if (error) throw error;

    streakService.recordActivity(studentId).catch(() => {});
    return { ...result, attemptId: data.id, durationSeconds: duration };
  },
};
