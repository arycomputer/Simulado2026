import { useCallback, useEffect, useRef, useState } from 'react';
import type { AlternativaLetra, Questao } from '../types.ts';

export interface SpeechPtBrState {
  isSupported: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  activeId: string | null;
  rate: number;
  voiceName: string | null;
  setRate: (rate: number) => void;
  speakText: (text: string, id: string) => void;
  speakQuestion: (
    questao: Questao,
    options?: { includeAlternatives?: boolean; includeCommentary?: boolean; id?: string },
  ) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

const LETRAS: AlternativaLetra[] = ['A', 'B', 'C', 'D', 'E'];

function cleanForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, (block) => {
      const inner = block.slice(3, -3).replace(/^[a-zA-Z]+\n/, '');
      return ` código: ${inner.replace(/\n+/g, ', ')} `;
    })
    .replace(/`([^`]+)`/g, '$1')
    .replace(/->/g, ' resulta em ')
    .replace(/≥|>=/g, ' maior ou igual a ')
    .replace(/≤|<=/g, ' menor ou igual a ')
    .replace(/\n+/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickPtBrVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const ptBr = voices.filter((v) => {
    const lang = v.lang.toLowerCase().replace('_', '-');
    return lang === 'pt-br' || lang.startsWith('pt-br-');
  });
  if (ptBr.length > 0) {
    const preferred = ptBr.find(
      (v) =>
        /google|microsoft|natural|luciana|daniel|maria|francisca|antonio/i.test(v.name),
    );
    return preferred || ptBr[0];
  }
  const anyPt = voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
  return anyPt || null;
}

export function useSpeechPtBr(): SpeechPtBrState {
  const isSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window;

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [rate, setRateState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('avancasim-speech-rate');
      const parsed = saved ? Number(saved) : 1;
      return parsed >= 0.75 && parsed <= 2 ? parsed : 1;
    } catch {
      return 1;
    }
  });
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (!isSupported) return;
    const syncVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      const chosen = pickPtBrVoice(voices);
      if (chosen) setSelectedVoice(chosen);
    };
    syncVoices();
    window.speechSynthesis.addEventListener('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', syncVoices);
      window.speechSynthesis.cancel();
    };
  }, [isSupported]);

  const setRate = useCallback((nextRate: number) => {
    setRateState(nextRate);
    try {
      localStorage.setItem('avancasim-speech-rate', String(nextRate));
    } catch {
      // Ignore storage error
    }
  }, []);

  const stop = useCallback(() => {
    if (!isSupported) return;
    utteranceRef.current = null;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveId(null);
  }, [isSupported]);

  const pause = useCallback(() => {
    if (!isSupported) return;
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, [isSupported]);

  const resume = useCallback(() => {
    if (!isSupported) return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, [isSupported]);

  const speakText = useCallback(
    (text: string, id: string) => {
      if (!isSupported) return;
      const cleaned = cleanForSpeech(text);
      if (!cleaned) return;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = 'pt-BR';
      utterance.rate = rate;
      utterance.pitch = 1;
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
        setIsPaused(false);
        setActiveId(id);
      };
      utterance.onpause = () => {
        setIsPaused(true);
      };
      utterance.onresume = () => {
        setIsPaused(false);
      };
      utterance.onend = () => {
        if (utteranceRef.current === utterance) {
          utteranceRef.current = null;
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveId(null);
        }
      };
      utterance.onerror = () => {
        if (utteranceRef.current === utterance) {
          utteranceRef.current = null;
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveId(null);
        }
      };

      utteranceRef.current = utterance;
      setIsSpeaking(true);
      setIsPaused(false);
      setActiveId(id);
      window.speechSynthesis.speak(utterance);
    },
    [isSupported, rate, selectedVoice],
  );

  const speakQuestion = useCallback(
    (
      questao: Questao,
      options?: { includeAlternatives?: boolean; includeCommentary?: boolean; id?: string },
    ) => {
      const includeAlternatives = options?.includeAlternatives ?? true;
      const includeCommentary = options?.includeCommentary ?? false;
      const parts: string[] = [
        `Questão ${questao.numero}. ${questao.disciplina}.`,
        questao.enunciado,
      ];

      if (includeAlternatives) {
        for (const letra of LETRAS) {
          parts.push(`Alternativa ${letra}: ${questao.alternativas[letra]}.`);
        }
      }

      if (includeCommentary) {
        parts.push(
          questao.anulada
            ? `Questão anulada pela banca. Comentário: ${questao.comentario}`
            : `Gabarito oficial: alternativa ${questao.gabarito}. Comentário: ${questao.comentario}`,
        );
      }

      speakText(parts.join(' '), options?.id || questao.id);
    },
    [speakText],
  );

  return {
    isSupported,
    isSpeaking,
    isPaused,
    activeId,
    rate,
    voiceName: selectedVoice?.name || null,
    setRate,
    speakText,
    speakQuestion,
    pause,
    resume,
    stop,
  };
}
