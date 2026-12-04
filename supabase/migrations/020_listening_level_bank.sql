-- ============================================================
-- 020_listening_level_bank.sql
-- LISTENING THEO TRÌNH ĐỘ (A1 – A2 – B1 – B2)
--
-- • Giáo viên tạo bài nghe dạng IELTS, gắn trình độ.
-- • Học sinh nhấn 1 trình độ → hệ thống chọn NGẪU NHIÊN 1 bài.
-- • Mỗi lượt làm được lưu 1 dòng trong listening_level_attempts:
--     completed_at IS NULL  → đang làm (giữ bài, không cho đổi bài)
--     completed_at NOT NULL → đã nhấn "Hoàn thành bài tập" (tính 1 lần làm)
-- • Đạt khi score >= 80.
--
-- Chạy file này trên Supabase SQL Editor (an toàn khi chạy lại).
-- ============================================================

create table if not exists public.listening_level_tests (
  id               uuid        primary key default gen_random_uuid(),
  teacher_id       uuid        references public.profiles(id) on delete cascade,  -- null = bài mẫu
  level            text        not null check (level in ('A1', 'A2', 'B1', 'B2')),
  title            text        not null,
  audio_url        text,                       -- file MP3 (Supabase Storage) hoặc URL
  transcript       text,                       -- script; dùng giọng đọc máy nếu không có audio
  question_groups  jsonb       not null default '[]'::jsonb,  -- các nhóm câu hỏi dạng IELTS
  total_questions  integer     not null default 0,
  published        boolean     not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists listening_level_tests_level_idx
  on public.listening_level_tests (level, published);
create index if not exists listening_level_tests_teacher_idx
  on public.listening_level_tests (teacher_id);

comment on table public.listening_level_tests is
  'Ngân hàng bài nghe dạng IELTS theo trình độ A1–B2. Học sinh nhận bài ngẫu nhiên.';


create table if not exists public.listening_level_attempts (
  id                uuid        primary key default gen_random_uuid(),
  test_id           uuid        not null references public.listening_level_tests(id) on delete cascade,
  student_id        uuid        not null references public.profiles(id) on delete cascade,
  level             text        not null check (level in ('A1', 'A2', 'B1', 'B2')),
  started_at        timestamptz not null default now(),
  completed_at      timestamptz,
  score             numeric(5,2),
  correct_count     integer     not null default 0,
  total_questions   integer     not null default 0,
  duration_seconds  integer,
  passed            boolean     not null default false,   -- score >= 80
  answers           jsonb
);

create index if not exists listening_level_attempts_student_idx
  on public.listening_level_attempts (student_id, level, started_at desc);
create index if not exists listening_level_attempts_test_idx
  on public.listening_level_attempts (test_id);

comment on table public.listening_level_attempts is
  'Lượt làm bài Listening theo trình độ. completed_at null = đang làm dở.';

-- Name-only login mode: authorization xử lý ở service layer (giống các bảng khác, xem 008)
alter table public.listening_level_tests    disable row level security;
alter table public.listening_level_attempts disable row level security;
