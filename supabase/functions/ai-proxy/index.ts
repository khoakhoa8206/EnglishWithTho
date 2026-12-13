import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const DEEPSEEK_API_KEY = Deno.env.get('DEEPSEEK_API_KEY');
const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';
const MODEL = 'deepseek-flash';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Supabase hard-kill edge function sau ~150s (HTTP 546, không có body) → tự dừng trước đó
// để còn trả lỗi tử tế.
const TOTAL_BUDGET_MS = 140000;
const MIN_RETRY_MS = 20000; // còn ít hơn mức này thì retry cũng không kịp

async function callDeepSeek(
  prompt: string,
  max_tokens: number,
  deadline: number,
  attempt = 1,
): Promise<{ content: string; model?: string }> {
  let res: Response;
  let data;
  try {
    res = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: Math.min(max_tokens, 32768),
        temperature: 0.1, // Thấp hơn → bám format hơn
        // DeepSeek bật thinking mặc định: chậm, tốn token và làm temperature mất tác dụng
        thinking: { type: 'disabled' },
      }),
      signal: AbortSignal.timeout(deadline - Date.now()), // bao cả lúc đọc body
    });
    data = await res.json().catch((e) => {
      if (e.name === 'SyntaxError') return null; // body không phải JSON → báo lỗi theo HTTP status
      throw e;
    });
  } catch (e) {
    const name = (e as Error).name;
    if (name !== 'TimeoutError' && name !== 'AbortError') throw e;
    throw new Error('AI phản hồi quá chậm. Vui lòng thử lại sau ít phút hoặc chia tài liệu ngắn hơn.');
  }

  if (!res.ok) {
    if ([429, 500, 503].includes(res.status) && attempt <= 3 && deadline - Date.now() > MIN_RETRY_MS) {
      console.warn(`DeepSeek ${res.status} — Retry ${attempt}/3...`);
      await new Promise((r) => setTimeout(r, attempt * 2000));
      return callDeepSeek(prompt, max_tokens, deadline, attempt + 1);
    }
    console.error('DeepSeek API error:', res.status, JSON.stringify(data));
    if (res.status === 401) throw new Error('DEEPSEEK_API_KEY không hợp lệ.');
    if (res.status === 402) throw new Error('Tài khoản DeepSeek đã hết tiền. Vui lòng nạp thêm.');
    throw new Error(`DeepSeek API error: ${data?.error?.message || `HTTP ${res.status}`}`);
  }

  const choice = data?.choices?.[0];
  const content = choice?.message?.content ?? '';
  if (!content.trim()) {
    console.error(`DeepSeek content rỗng (finish=${choice?.finish_reason})`);
    throw new Error('AI trả về nội dung rỗng. Vui lòng thử lại.');
  }
  return { content, model: data?.model };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    if (!DEEPSEEK_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'DEEPSEEK_API_KEY chưa được cấu hình' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { prompt, max_tokens = 2000 } = await req.json();

    if (!prompt) {
      return new Response(
        JSON.stringify({ error: 'Thiếu prompt' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const result = await callDeepSeek(prompt, max_tokens, Date.now() + TOTAL_BUDGET_MS);

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (err) {
    console.error('ai-proxy error:', err);
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
