-- ============================================================
-- 021_listening_level_samples.sql  (TUỲ CHỌN)
-- 4 bài nghe mẫu dạng IELTS — mỗi trình độ A1, A2, B1, B2 một bài.
-- Không có file audio: học sinh nghe bằng giọng đọc máy từ transcript.
-- Giáo viên có thể sửa / ẩn / xoá trong Listening → "Listening theo trình độ".
-- Chạy SAU 020. Chạy lại nhiều lần không bị trùng (kiểm tra theo tên bài).
-- ============================================================

insert into public.listening_level_tests (level, title, transcript, question_groups, total_questions)
select v.level, v.title, v.transcript, v.question_groups, v.total_questions
from (values
  ('A1', 'Joining a swimming club', 'Receptionist: Good morning, Greenway Sports Centre. How can I help you?
Man: Hello. I want to join the swimming club, please.
Receptionist: OK. What''s your name?
Man: David Cole. That''s C, O, L, E.
Receptionist: Thank you. And how old are you, David?
Man: I''m twenty-five.
Receptionist: And your address?
Man: I live at 14 Park Road.
Receptionist: Great. Which day do you want to swim? We have classes on Tuesday and Friday.
Man: Friday, please. Tuesday is not good for me.
Receptionist: The Friday class starts at seven o''clock in the evening.
Man: Seven in the evening. That''s fine.
Receptionist: It costs twenty pounds a month.
Man: OK. Do I need to bring anything?
Receptionist: Yes, please bring a towel. We have a café, so you don''t need to bring food.
Man: Can I come by bus?
Receptionist: Yes, the number 9 bus stops outside. There''s no car park, sorry.
Man: No problem. Thank you!',
   '[{"type": "form_completion", "word_limit": "ONE WORD AND/OR A NUMBER", "instruction": "Complete the form below.\nWrite ONE WORD AND/OR A NUMBER for each answer.", "title": "SWIMMING CLUB – NEW MEMBER", "table_headers": "", "pick": 2, "image_url": "", "options": [], "questions": [{"prompt": "Name: David ___", "answer": "Cole"}, {"prompt": "Age: ___", "answer": "25/twenty-five/twenty five"}, {"prompt": "Address: ___ Park Road", "answer": "14/fourteen"}, {"prompt": "Class day: ___", "answer": "Friday"}, {"prompt": "Cost per month: £___", "answer": "20/twenty"}]}, {"type": "mcq_single", "word_limit": "", "instruction": "Choose the correct letter, A, B or C.", "title": "", "table_headers": "", "pick": 2, "image_url": "", "options": [], "questions": [{"prompt": "What time does the Friday class start?", "options": ["7 am", "7 pm", "9 pm"], "answer": "B"}, {"prompt": "What should David bring?", "options": ["some food", "a towel", "a swimming cap"], "answer": "B"}, {"prompt": "How can David get to the sports centre?", "options": ["by bus", "by car", "by train"], "answer": "A"}]}]'::jsonb, 8),
  ('A2', 'A tour of the City Museum', 'Guide: Good morning, everyone, and welcome to the City Museum. My name is Laura and I''m your guide today.
Guide: Our tour takes about ninety minutes. We start here on the ground floor, in the history room, where you can see old coins and maps of the city.
Guide: Then we go up to the first floor to see the dinosaur bones. This is the most popular part of the museum, so it can be busy.
Guide: After that, there''s a short break. The café is next to the gift shop, and today all drinks are half price.
Guide: Please don''t take photos in the painting gallery on the second floor, because the light can damage the pictures. You can take photos everywhere else.
Guide: The museum closes at half past five today, but the gift shop stays open until six.
Guide: If you lose something, please go to the information desk near the main entrance. OK, let''s begin!',
   '[{"type": "note_completion", "word_limit": "ONE WORD AND/OR A NUMBER", "instruction": "Complete the notes below.\nWrite ONE WORD AND/OR A NUMBER for each answer.", "title": "CITY MUSEUM TOUR", "table_headers": "", "pick": 2, "image_url": "", "options": [], "questions": [{"prompt": "Guide''s name: ___", "answer": "Laura"}, {"prompt": "Length of tour: about ___ minutes", "answer": "90/ninety"}, {"prompt": "Ground floor: old coins and ___ of the city", "answer": "maps"}, {"prompt": "First floor: dinosaur ___", "answer": "bones"}, {"prompt": "Café: all ___ are half price today", "answer": "drinks"}]}, {"type": "mcq_single", "word_limit": "", "instruction": "Choose the correct letter, A, B or C.", "title": "", "table_headers": "", "pick": 2, "image_url": "", "options": [], "questions": [{"prompt": "Where are visitors NOT allowed to take photos?", "options": ["in the history room", "in the painting gallery", "in the café"], "answer": "B"}, {"prompt": "What time does the museum close today?", "options": ["5.30", "6.00", "6.30"], "answer": "A"}, {"prompt": "Where should visitors go if they lose something?", "options": ["the gift shop", "the café", "the information desk"], "answer": "C"}]}]'::jsonb, 8),
  ('B1', 'Volunteering at a festival', 'Coordinator: Thanks for offering to help at the Riverside Festival, Jake. Let me tell you about the different areas.
Jake: Great, I''m really looking forward to it.
Coordinator: The music stage is right by the river. Volunteers there mainly hand out bottles of water, because it gets very hot in the afternoon.
Jake: OK.
Coordinator: Then there''s the food market. That area needs people to collect rubbish, as we want to keep the park clean.
Jake: Makes sense.
Coordinator: In the children''s tent, volunteers read stories to the kids. It''s quieter work, but you need a lot of patience.
Jake: I''d enjoy that, actually.
Coordinator: The car park is where we need people to direct traffic. Lots of visitors arrive at the same time, so it can be stressful.
Jake: And what about the main entrance?
Coordinator: At the main entrance, volunteers check tickets and give everyone a map of the site.
Jake: Right. When do I need to arrive?
Coordinator: Please arrive at eight fifteen on Saturday morning. We''ll have a short meeting in the blue tent before the gates open at nine.
Jake: Should I bring anything?
Coordinator: Wear comfortable shoes, because you''ll be standing for hours. We''ll give you a yellow T-shirt, so everyone knows you''re a volunteer.
Jake: And what about lunch?
Coordinator: Lunch is free for volunteers. Just show your badge at the food market.
Jake: Perfect. Thanks!',
   '[{"type": "matching", "word_limit": "", "instruction": "What will volunteers do in each area of the festival?\nChoose FIVE answers from the box and write the correct letter, A–G, next to Questions 1–5.", "title": "", "table_headers": "", "pick": 2, "image_url": "", "options": [{"key": "A", "text": "check tickets"}, {"key": "B", "text": "read stories"}, {"key": "C", "text": "give out water"}, {"key": "D", "text": "direct traffic"}, {"key": "E", "text": "collect rubbish"}, {"key": "F", "text": "sell food"}, {"key": "G", "text": "clean the toilets"}], "questions": [{"prompt": "Music stage", "answer": "C"}, {"prompt": "Food market", "answer": "E"}, {"prompt": "Children''s tent", "answer": "B"}, {"prompt": "Car park", "answer": "D"}, {"prompt": "Main entrance", "answer": "A"}]}, {"type": "sentence_completion", "word_limit": "NO MORE THAN TWO WORDS AND/OR A NUMBER", "instruction": "Complete the sentences below.\nWrite NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.", "title": "", "table_headers": "", "pick": 2, "image_url": "", "options": [], "questions": [{"prompt": "Volunteers should arrive at ___ on Saturday morning.", "answer": "8.15/8:15/8.15 am/8:15 am/eight fifteen/quarter past eight"}, {"prompt": "There will be a short meeting in the ___ before the gates open.", "answer": "blue tent"}, {"prompt": "Volunteers should wear comfortable ___.", "answer": "shoes"}, {"prompt": "To get a free lunch, volunteers must show their ___.", "answer": "badge/badges"}]}]'::jsonb, 9),
  ('B2', 'Lecture: sleep and memory', 'Lecturer: Good afternoon. Today I want to look at the relationship between sleep and memory, an area where research has developed rapidly over the last twenty years.
Lecturer: For a long time, scientists assumed that the brain was simply resting during sleep. We now know that this is far from true. In fact, one of the brain''s most important jobs at night is to sort through the information we''ve taken in during the day.
Lecturer: Let me start with a study carried out in 2019 at a university in Canada. Researchers asked two groups of students to learn a list of forty unfamiliar words.
Lecturer: The first group learned the words in the morning and were tested twelve hours later, in the evening. The second group learned the words in the evening and were tested the next morning, after a night''s sleep.
Lecturer: What''s interesting is that the second group remembered almost thirty per cent more words. Surprisingly, the amount of time each group spent studying made no difference.
Lecturer: So what''s happening? It seems that during deep sleep, the brain replays the day''s experiences and moves important memories into long-term storage. This happens mostly in the first half of the night, which is why going to bed very late can be a problem, even if you then sleep in.
Lecturer: Now, a few practical points for students. First, staying up all night to revise before an exam is likely to backfire: you lose exactly the stage of sleep that helps you keep information.
Lecturer: Second, a short nap of around twenty minutes after studying appears to help, although longer naps can leave people feeling confused.
Lecturer: And finally, using a phone in bed delays sleep, because the light from the screen tells the brain that it''s still daytime.',
   '[{"type": "table_completion", "word_limit": "ONE WORD AND/OR A NUMBER", "instruction": "Complete the table below.\nWrite ONE WORD AND/OR A NUMBER for each answer.", "title": "THE 2019 STUDY", "table_headers": "Study detail | Information", "pick": 2, "image_url": "", "options": [], "questions": [{"prompt": "Number of words students learned | ___", "answer": "40/forty"}, {"prompt": "Group 1 was tested after | ___ hours", "answer": "12/twelve"}, {"prompt": "Group 2 remembered | about ___ per cent more words", "answer": "30/thirty"}]}, {"type": "mcq_single", "word_limit": "", "instruction": "Choose the correct letter, A, B or C.", "title": "", "table_headers": "", "pick": 2, "image_url": "", "options": [], "questions": [{"prompt": "Scientists used to believe that, during sleep, the brain was", "options": ["sorting information.", "resting.", "replaying the day."], "answer": "B"}, {"prompt": "Most memory processing happens", "options": ["in the first half of the night.", "in the second half of the night.", "during short naps."], "answer": "A"}, {"prompt": "What does the lecturer say about naps?", "options": ["Any nap improves memory.", "A nap of about 20 minutes can help.", "Naps usually make students confused."], "answer": "B"}]}, {"type": "mcq_multi", "word_limit": "", "instruction": "Choose TWO letters, A–E.", "title": "", "table_headers": "", "pick": 2, "image_url": "", "options": [], "questions": [{"prompt": "Which TWO things does the lecturer advise students to avoid?", "options": ["staying up all night before an exam", "taking a short nap after studying", "using a phone in bed", "reading before going to sleep", "studying in the evening"], "answer": "A,C"}]}]'::jsonb, 8)
) as v(level, title, transcript, question_groups, total_questions)
where not exists (
  select 1 from public.listening_level_tests t where t.title = v.title and t.teacher_id is null
);
