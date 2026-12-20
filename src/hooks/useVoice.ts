import { useCallback, useEffect, useRef, useState } from 'react';
import { parseVoiceCommand, type VoiceCommand } from '../lib/voice';

// טיפוסים מינימליים – Web Speech API עדיין לא בספריית ה-DOM של TypeScript בכל הדפדפנים
interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionCtor = new () => Recognition;

function getRecognition(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const speechRecognitionSupported = () => typeof window !== 'undefined' && getRecognition() !== null;
export const speechSynthesisSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

function hebrewVoice(): SpeechSynthesisVoice | undefined {
  return speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith('he') || v.lang?.toLowerCase().startsWith('iw'));
}

/** הקראה בקול בעברית. מחזיר false אם אין תמיכה. */
export function speak(text: string): boolean {
  if (!speechSynthesisSupported()) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'he-IL';
  u.rate = 0.95;
  const voice = hebrewVoice();
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
  return true;
}

export function stopSpeaking() {
  if (speechSynthesisSupported()) speechSynthesis.cancel();
}

/**
 * מאזין לפקודות קוליות בעברית ("הבא", "הקודם", "שוב", "טיימר", "עצור") כל עוד enabled.
 * דורש אינטרנט בכרום (הזיהוי נעשה בשרת) ואישור מיקרופון.
 */
export function useVoiceCommands(enabled: boolean, onCommand: (cmd: VoiceCommand) => void) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [error, setError] = useState('');
  const handler = useRef(onCommand);
  handler.current = onCommand;

  useEffect(() => {
    const Ctor = getRecognition();
    if (!enabled || !Ctor) return;
    let active = true;
    let rec: Recognition | null = null;
    setError('');

    const begin = () => {
      if (!active) return;
      rec = new Ctor();
      rec.lang = 'he-IL';
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (!e.results[i].isFinal) continue;
          const text = e.results[i][0].transcript;
          // לא להגיב לקול של ההקראה עצמה
          if (speechSynthesisSupported() && speechSynthesis.speaking) continue;
          setHeard(text);
          const cmd = parseVoiceCommand(text);
          if (cmd) handler.current(cmd);
        }
      };
      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          active = false;
          setError('צריך לאשר גישה למיקרופון');
        } else if (e.error === 'network') {
          active = false;
          setError('פקודות קוליות צריכות חיבור לאינטרנט');
        }
      };
      // הזיהוי נעצר מעצמו אחרי שקט – מפעילים מחדש
      rec.onend = () => {
        setListening(false);
        if (active) window.setTimeout(begin, 300);
      };
      try {
        rec.start();
        setListening(true);
      } catch {
        /* כבר רץ */
      }
    };
    begin();
    return () => {
      active = false;
      rec?.abort();
      setListening(false);
    };
  }, [enabled]);

  const clearError = useCallback(() => setError(''), []);
  return { listening, heard, error, clearError };
}
