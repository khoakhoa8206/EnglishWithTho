// src/components/listening/level/TtsPlayer.jsx
// Phát transcript bằng giọng đọc máy (Web Speech API) khi bài nghe chưa có file audio.
// Dòng dạng "Tên: lời thoại" → mỗi người nói một giọng khác nhau, không đọc tên.
import { useEffect, useMemo, useRef, useState } from 'react';
import './listeningLevel.css';

const SPEEDS = [0.75, 1, 1.25];
const SPEAKER_RE = /^\s*([A-Z][A-Za-z .'-]{0,24}|Speaker \d|Man|Woman)\s*:\s*(.+)$/;

function parseLines(transcript) {
  return String(transcript || '')
    .split(/\n+/)
    .map(l => l.trim())
    .filter(Boolean)
    .map(line => {
      const m = line.match(SPEAKER_RE);
      return m ? { speaker: m[1].trim(), text: m[2].trim() } : { speaker: null, text: line };
    });
}

export default function TtsPlayer({ transcript }) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const lines = useMemo(() => parseLines(transcript), [transcript]);
  const [voices, setVoices]   = useState([]);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex]     = useState(0);
  const [speed, setSpeed]     = useState(1);
  const runRef = useRef(0); // id của lượt phát hiện tại (để huỷ lượt cũ)
  const speedRef = useRef(1);
  speedRef.current = speed;

  useEffect(() => {
    if (!supported) return undefined;
    const load = () => setVoices(window.speechSynthesis.getVoices().filter(v => /^en(-|_|$)/i.test(v.lang)));
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', load);
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  // Mỗi người nói → 1 giọng (ưu tiên giọng Anh-Anh cho đúng chất IELTS)
  const voiceFor = useMemo(() => {
    const sorted = [...voices].sort((a, b) => (b.lang === 'en-GB') - (a.lang === 'en-GB'));
    const speakers = [...new Set(lines.map(l => l.speaker).filter(Boolean))];
    const map = {};
    speakers.forEach((s, i) => { map[s] = sorted.length ? sorted[i % sorted.length] : null; });
    return (speaker) => (speaker ? map[speaker] : sorted[0]) || null;
  }, [voices, lines]);

  const speakFrom = (start) => {
    const run = ++runRef.current;
    window.speechSynthesis.cancel();
    const step = (i) => {
      if (run !== runRef.current) return;
      if (i >= lines.length) { setPlaying(false); setIndex(0); return; }
      setIndex(i);
      const u = new SpeechSynthesisUtterance(lines[i].text);
      const v = voiceFor(lines[i].speaker);
      if (v) u.voice = v;
      u.lang = v?.lang || 'en-GB';
      u.rate = speedRef.current;
      u.onend = () => setTimeout(() => step(i + 1), 350);
      u.onerror = () => { if (run === runRef.current) setPlaying(false); };
      window.speechSynthesis.speak(u);
    };
    setPlaying(true);
    step(start);
  };

  const toggle = () => {
    if (playing) { runRef.current++; window.speechSynthesis.cancel(); setPlaying(false); }
    else speakFrom(index);
  };
  const restart = () => { runRef.current++; window.speechSynthesis.cancel(); setPlaying(false); setIndex(0); };
  const cycleSpeed = () => setSpeed(s => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length]);

  if (!supported || !lines.length) {
    return <div className="ll-tts"><span className="ll-tts-note">Trình duyệt chưa hỗ trợ giọng đọc. Hãy thử Chrome, Edge hoặc Safari.</span></div>;
  }

  const pct = lines.length ? Math.round((index / lines.length) * 100) : 0;
  return (
    <div className="ll-tts">
      <div className="ll-tts-row">
        <button type="button" className="ll-tts-play" onClick={toggle} aria-label={playing ? 'Tạm dừng' : 'Phát'}>
          {playing ? '⏸' : '▶'}
        </button>
        <div className="ll-tts-bar" aria-hidden="true"><span style={{ width: `${playing ? Math.max(pct, 3) : pct}%` }} /></div>
        <button type="button" className="ll-tts-speed" onClick={cycleSpeed} aria-label={`Tốc độ ${speed}x`}>{speed}x</button>
        <button type="button" className="ll-tts-speed" onClick={restart} aria-label="Nghe lại từ đầu">↺</button>
      </div>
      <span className="ll-tts-note">🔊 Giọng đọc máy · đoạn {Math.min(index + 1, lines.length)}/{lines.length}</span>
    </div>
  );
}
