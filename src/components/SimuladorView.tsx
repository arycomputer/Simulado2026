import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Square,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import type {
  AlternativaLetra,
  Disciplina,
  Prova,
  Questao,
  TentativaSimulado,
} from '../types.ts';
import type { SimuladoConfig } from './ProvasHomeView.tsx';
import type { SpeechPtBrState } from '../hooks/useSpeechPtBr.ts';
import { FormattedText } from './FormattedText.tsx';

interface SimuladorViewProps {
  config: SimuladoConfig | null;
  reviewAttempt: TentativaSimulado | null;
  provas: Prova[];
  questoes: Questao[];
  favoritos: string[];
  speech: SpeechPtBrState;
  onToggleFavorito: (questaoId: string) => void;
  onFinishAttempt: (tentativa: TentativaSimulado) => Promise<void>;
  onStartSimulado: (config: SimuladoConfig) => void;
  onEditQuestion: (questao: Questao) => void;
  onOpenPdf: (page?: number) => void;
  onGoToProvas: () => void;
  onClearActive: () => void;
}

const LETRAS: AlternativaLetra[] = ['A', 'B', 'C', 'D', 'E'];
const SPEECH_RATES = [0.9, 1, 1.25, 1.5];
const ORDEM_DISCIPLINAS: Disciplina[] = [
  'Língua Portuguesa',
  'Matemática',
  'Informática Básica',
  'Conhecimentos Específicos',
  'Legislação Municipal',
];

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SimuladorView: React.FC<SimuladorViewProps> = ({
  config,
  reviewAttempt,
  provas,
  questoes,
  favoritos,
  speech,
  onToggleFavorito,
  onFinishAttempt,
  onStartSimulado,
  onEditQuestion,
  onOpenPdf,
  onGoToProvas,
  onClearActive,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [respostas, setRespostas] = useState<Record<string, AlternativaLetra | null>>({});
  const [verificadas, setVerificadas] = useState<Record<string, boolean>>({});
  const [revisaoIds, setRevisaoIds] = useState<string[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerPaused, setTimerPaused] = useState(false);
  const [showConfirmFinish, setShowConfirmFinish] = useState(false);
  const [showSummaryScreen, setShowSummaryScreen] = useState(false);
  const [completedAttempt, setCompletedAttempt] = useState<TentativaSimulado | null>(null);
  const [showEnunciadoInCartao, setShowEnunciadoInCartao] = useState(false);
  const [savingResult, setSavingResult] = useState(false);

  const activeSourceIds = useMemo(() => {
    if (reviewAttempt) return reviewAttempt.questaoIds;
    if (config) return config.questaoIds;
    return [];
  }, [config, reviewAttempt]);

  const sessionQuestions = useMemo(() => {
    const map = new Map(questoes.map((q) => [q.id, q]));
    return activeSourceIds.map((id) => map.get(id)).filter((q): q is Questao => Boolean(q));
  }, [activeSourceIds, questoes]);

  const provaMap = useMemo(() => new Map(provas.map((p) => [p.id, p])), [provas]);

  const groupedCartao = useMemo(() => {
    const buckets = new Map<Disciplina, Array<{ q: Questao; idx: number }>>();
    for (const disc of ORDEM_DISCIPLINAS) {
      buckets.set(disc, []);
    }
    sessionQuestions.forEach((q, idx) => {
      const list = buckets.get(q.disciplina);
      if (list) {
        list.push({ q, idx });
      } else {
        buckets.set(q.disciplina, [{ q, idx }]);
      }
    });
    return Array.from(buckets.entries())
      .filter(([, items]) => items.length > 0)
      .map(([disciplina, items]) => ({ disciplina, items }));
  }, [sessionQuestions]);

  // Reset state when a new config or reviewAttempt starts
  useEffect(() => {
    speech.stop();
    if (reviewAttempt) {
      setCurrentIndex(0);
      setRespostas(reviewAttempt.respostas || {});
      setRevisaoIds(reviewAttempt.revisaoIds || []);
      const allVerified: Record<string, boolean> = {};
      for (const id of reviewAttempt.questaoIds) {
        allVerified[id] = true;
      }
      setVerificadas(allVerified);
      setElapsedSeconds(reviewAttempt.duracaoSegundos);
      setTimerPaused(true);
      setShowConfirmFinish(false);
      setCompletedAttempt(reviewAttempt);
      setShowSummaryScreen(false);
    } else if (config) {
      setCurrentIndex(0);
      setRespostas({});
      setVerificadas({});
      setRevisaoIds([]);
      setElapsedSeconds(0);
      setTimerPaused(false);
      setShowConfirmFinish(false);
      setCompletedAttempt(null);
      setShowSummaryScreen(false);
      setShowEnunciadoInCartao(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, reviewAttempt]);

  // Stop voice when switching question index
  useEffect(() => {
    speech.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, showSummaryScreen]);

  const isReviewMode = Boolean(completedAttempt || reviewAttempt);
  const currentQuestion = sessionQuestions[currentIndex];

  // Timer tick
  useEffect(() => {
    if (!config || isReviewMode || timerPaused) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [config, isReviewMode, timerPaused]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!currentQuestion || showSummaryScreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        setCurrentIndex((prev) => Math.min(sessionQuestions.length - 1, prev + 1));
        return;
      }
      if (e.key === 'ArrowLeft') {
        setCurrentIndex((prev) => Math.max(0, prev - 1));
        return;
      }

      if (!isReviewMode) {
        const upper = e.key.toUpperCase();
        const numMap: Record<string, AlternativaLetra> = {
          '1': 'A',
          '2': 'B',
          '3': 'C',
          '4': 'D',
          '5': 'E',
        };
        const chosenLetter = LETRAS.includes(upper as AlternativaLetra)
          ? (upper as AlternativaLetra)
          : numMap[e.key];

        if (chosenLetter && !verificadas[currentQuestion.id]) {
          setRespostas((prev) => ({ ...prev, [currentQuestion.id]: chosenLetter }));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentQuestion, isReviewMode, sessionQuestions.length, showSummaryScreen, verificadas]);

  if (!config && !reviewAttempt) {
    return (
      <div className="mx-auto max-w-[1000px] px-4 py-14 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900 sm:p-12">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Nenhum simulado em andamento
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Escolha uma das 5 provas completas do Instituto Avança São Paulo ou monte um simulado
            filtrado por disciplina.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGoToProvas}
              className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Escolher Prova ou Configurar
            </button>
            <button
              type="button"
              onClick={() => {
                const shuffled = [...questoes].sort(() => Math.random() - 0.5).slice(0, 20);
                onStartSimulado({
                  titulo: 'Simulado Rápido — 20 Questões Aleatórias',
                  questaoIds: shuffled.map((q) => q.id),
                  modo: 'estudo',
                  formato: 'completo',
                  usarCronometro: true,
                  minutosLimite: 60,
                });
              }}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Iniciar Simulado Rápido (20 questões)
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (sessionQuestions.length === 0) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-12 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Nenhuma questão encontrada para este simulado.
        </p>
        <button
          type="button"
          onClick={onGoToProvas}
          className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
        >
          Voltar às Provas
        </button>
      </div>
    );
  }

  const handleSelectAlternativa = (letra: AlternativaLetra) => {
    if (isReviewMode || !currentQuestion) return;
    if (verificadas[currentQuestion.id]) return;
    setRespostas((prev) => ({
      ...prev,
      [currentQuestion.id]: prev[currentQuestion.id] === letra ? null : letra,
    }));
  };

  const handleVerificarAtual = () => {
    if (!currentQuestion) return;
    setVerificadas((prev) => ({ ...prev, [currentQuestion.id]: true }));
  };

  const handleToggleRevisao = (id: string) => {
    setRevisaoIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleFinalizeSimulado = async () => {
    if (!config) return;
    speech.stop();
    let acertos = 0;
    let erros = 0;
    let emBranco = 0;
    let anuladas = 0;

    for (const q of sessionQuestions) {
      if (q.anulada || q.gabarito === 'X') {
        anuladas += 1;
        acertos += 1;
        continue;
      }
      const resp = respostas[q.id] ?? null;
      if (!resp) {
        emBranco += 1;
      } else if (resp === q.gabarito) {
        acertos += 1;
      } else {
        erros += 1;
      }
    }

    const total = sessionQuestions.length;
    const percentual = total > 0 ? Math.round((acertos / total) * 1000) / 10 : 0;

    const tentativa: TentativaSimulado = {
      id: `sim-${Date.now()}`,
      titulo: config.titulo,
      criadoEm: new Date().toISOString(),
      modo: config.modo,
      formato: config.formato,
      duracaoSegundos: elapsedSeconds,
      totalQuestoes: total,
      acertos,
      erros,
      emBranco,
      anuladas,
      percentual,
      questaoIds: sessionQuestions.map((q) => q.id),
      respostas,
      revisaoIds,
    };

    try {
      setSavingResult(true);
      await onFinishAttempt(tentativa);
      const allVerified: Record<string, boolean> = {};
      for (const q of sessionQuestions) {
        allVerified[q.id] = true;
      }
      setVerificadas(allVerified);
      setCompletedAttempt(tentativa);
      setShowConfirmFinish(false);
      setShowSummaryScreen(true);
    } finally {
      setSavingResult(false);
    }
  };

  const answeredCount = sessionQuestions.filter((q) => Boolean(respostas[q.id])).length;
  const activeAttempt = completedAttempt || reviewAttempt;

  // Post-exam summary screen
  if (showSummaryScreen && activeAttempt) {
    const byDisciplina = new Map<
      Disciplina,
      { total: number; acertos: number; erros: number; branco: number }
    >();
    const wrongQuestionIds: string[] = [];

    for (const q of sessionQuestions) {
      const entry = byDisciplina.get(q.disciplina) || {
        total: 0,
        acertos: 0,
        erros: 0,
        branco: 0,
      };
      entry.total += 1;
      const resp = activeAttempt.respostas[q.id] ?? null;
      if (q.anulada || q.gabarito === 'X') {
        entry.acertos += 1;
      } else if (!resp) {
        entry.branco += 1;
        wrongQuestionIds.push(q.id);
      } else if (resp === q.gabarito) {
        entry.acertos += 1;
      } else {
        entry.erros += 1;
        wrongQuestionIds.push(q.id);
      }
      byDisciplina.set(q.disciplina, entry);
    }

    return (
      <div className="mx-auto max-w-[1080px] space-y-8 px-4 py-8 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400">
                <Trophy className="h-4 w-4" aria-hidden="true" />
                Resultado do Simulado
              </div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                {activeAttempt.titulo}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Concluído em {formatSeconds(activeAttempt.duracaoSegundos)} ·{' '}
                {activeAttempt.modo === 'estudo' ? 'Modo Estudo' : 'Modo Prova Real'} ·{' '}
                {activeAttempt.formato === 'cartao' ? 'Cartão-Resposta' : 'Questões Completas'}
              </p>
            </div>

            <div className="text-left sm:text-right">
              <div className="font-mono text-4xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {activeAttempt.percentual}%
              </div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Aproveitamento Geral
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/70 dark:bg-emerald-950/40">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Acertos
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-900 dark:text-emerald-200 tabular-nums">
                {activeAttempt.acertos}
              </div>
            </div>

            <div className="rounded-lg border border-red-200 bg-red-50/70 p-4 dark:border-red-900/70 dark:bg-red-950/40">
              <div className="flex items-center gap-1.5 text-xs font-medium text-red-800 dark:text-red-300">
                <XCircle className="h-4 w-4" aria-hidden="true" />
                Erros
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-red-900 dark:text-red-200 tabular-nums">
                {activeAttempt.erros}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Em branco
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {activeAttempt.emBranco}
              </div>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/70 dark:bg-amber-950/40">
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                Anuladas
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-900 dark:text-amber-200 tabular-nums">
                {activeAttempt.anuladas}
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Desempenho por Disciplina
            </h2>
            <div className="mt-4 space-y-3">
              {Array.from(byDisciplina.entries()).map(([disc, dStats]) => {
                const pct = Math.round((dStats.acertos / dStats.total) * 100);
                return (
                  <div key={disc} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {disc}
                      </span>
                      <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        {dStats.acertos}/{dStats.total} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-blue-700 transition-all dark:bg-blue-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-6 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setCurrentIndex(0);
                setShowSummaryScreen(false);
              }}
              className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Revisar Gabarito Comentado
            </button>
            {wrongQuestionIds.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onStartSimulado({
                    titulo: `Reforço de Erros (${wrongQuestionIds.length} questões)`,
                    questaoIds: wrongQuestionIds,
                    modo: 'estudo',
                    formato: 'completo',
                    usarCronometro: false,
                    minutosLimite: Math.max(15, wrongQuestionIds.length * 3),
                  })
                }
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Refazer Erros e em Branco ({wrongQuestionIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClearActive();
                onGoToProvas();
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Voltar às Provas
            </button>
          </div>
        </div>
      </div>
    );
  }

  const provaAtual = provaMap.get(currentQuestion.provaId);
  const userChoice = respostas[currentQuestion.id] ?? null;
  const isRevealed = isReviewMode || Boolean(verificadas[currentQuestion.id]);
  const isFavorita = favoritos.includes(currentQuestion.id);
  const isMarcadaRevisao = revisaoIds.includes(currentQuestion.id);
  const formatoAtual = activeAttempt?.formato || config?.formato || 'completo';
  const modoAtual = activeAttempt?.modo || config?.modo || 'estudo';

  const tempoRestante =
    config && config.usarCronometro
      ? Math.max(0, config.minutosLimite * 60 - elapsedSeconds)
      : null;

  const isReadingQuestion = speech.isSpeaking && speech.activeId === `${currentQuestion.id}-full`;
  const isReadingComment = speech.isSpeaking && speech.activeId === `${currentQuestion.id}-comment`;

  const handleToggleQuestionSpeech = () => {
    if (isReadingQuestion) {
      if (speech.isPaused) {
        speech.resume();
      } else {
        speech.pause();
      }
      return;
    }
    speech.speakQuestion(currentQuestion, {
      id: `${currentQuestion.id}-full`,
      includeAlternatives: formatoAtual === 'completo' || showEnunciadoInCartao,
      includeCommentary: isRevealed,
    });
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:py-8">
      {/* Top context strip */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isReviewMode
              ? 'Modo Revisão'
              : modoAtual === 'estudo'
                ? 'Modo Estudo'
                : 'Modo Prova Real'}
            {' · '}
            {formatoAtual === 'cartao' ? 'Cartão-Resposta' : 'Simulado Completo'}
          </p>
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
            {activeAttempt?.titulo || config?.titulo}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          {isReviewMode && activeAttempt && (
            <button
              type="button"
              onClick={() => setShowSummaryScreen(true)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Ver Resumo da Nota ({activeAttempt.percentual}%)
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenPdf(currentQuestion.paginaPdf)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            PDF Pág. {currentQuestion.paginaPdf}
          </button>
        </div>
      </div>

      {/* Two-zone Sandbox Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Zone: Question Stage */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                Questão {currentIndex + 1} de {sessionQuestions.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>{provaAtual?.titulo || currentQuestion.provaId}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-blue-700 dark:text-blue-400">
                Q{String(currentQuestion.numero).padStart(2, '0')} — {currentQuestion.disciplina}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleRevisao(currentQuestion.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isMarcadaRevisao
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                {isMarcadaRevisao ? 'Marcada' : 'Revisar'}
              </button>
              <button
                type="button"
                onClick={() => onToggleFavorito(currentQuestion.id)}
                aria-label={isFavorita ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isFavorita
                    ? 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Bookmark
                  className={`h-3.5 w-3.5 ${isFavorita ? 'fill-blue-700 text-blue-700 dark:fill-blue-400 dark:text-blue-400' : ''}`}
                  aria-hidden="true"
                />
                {isFavorita ? 'Favorita' : 'Favoritar'}
              </button>
              <button
                type="button"
                onClick={() => onEditQuestion(currentQuestion)}
                title="Editar questão no banco JSON"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                Editar
              </button>
            </div>
          </div>

          {/* Voice Reading Toolbar (PT-BR) */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            {speech.isSupported ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleQuestionSpeech}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isReadingQuestion
                        ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-600'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isReadingQuestion ? (
                      speech.isPaused ? (
                        <>
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Retomar Leitura
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          Pausar Leitura
                        </>
                      )
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Ouvir Questão (PT-BR)
                      </>
                    )}
                  </button>

                  {speech.isSpeaking && (
                    <button
                      type="button"
                      onClick={speech.stop}
                      aria-label="Parar leitura por voz"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Square className="h-3 w-3" aria-hidden="true" />
                      Parar
                    </button>
                  )}

                  {speech.isSpeaking && (
                    <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                      {speech.isPaused ? 'Pausada' : 'Lendo em português...'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Velocidade:
                  </span>
                  <div className="flex rounded-md bg-slate-200/70 p-0.5 dark:bg-slate-800">
                    {SPEECH_RATES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => speech.setRate(r)}
                        className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums transition-colors ${
                          speech.rate === r
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        {r}x
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Leitura por voz (Web Speech API) indisponível neste navegador.
              </span>
            )}
          </div>

          {currentQuestion.anulada && (
            <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
              <div>
                <span className="font-semibold">Questão Anulada pela Banca:</span> Conforme o
                gabarito oficial definitivo, esta questão recebe pontuação automática na correção.
              </div>
            </div>
          )}

          {/* Question Body */}
          {formatoAtual === 'completo' || showEnunciadoInCartao ? (
            <div className="mt-5">
              <FormattedText
                text={currentQuestion.enunciado}
                className="text-[15px] sm:text-base text-slate-900 dark:text-slate-100"
              />
              {formatoAtual === 'cartao' && (
                <button
                  type="button"
                  onClick={() => setShowEnunciadoInCartao(false)}
                  className="mt-2 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  Ocultar enunciado e voltar ao modo cartão compacto
                </button>
              )}
            </div>
          ) : (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-sm text-slate-700 dark:text-slate-300">
                Modo Cartão-Resposta: marque a alternativa correspondente à{' '}
                <span className="font-semibold">
                  Questão {String(currentQuestion.numero).padStart(2, '0')}
                </span>{' '}
                da prova.
              </p>
              <button
                type="button"
                onClick={() => setShowEnunciadoInCartao(true)}
                className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400 whitespace-nowrap"
              >
                Exibir enunciado
              </button>
            </div>
          )}

          {/* Alternatives */}
          {formatoAtual === 'completo' || showEnunciadoInCartao ? (
            <div className="mt-6 space-y-2.5" role="radiogroup" aria-label="Alternativas">
              {LETRAS.map((letra) => {
                const isSelected = userChoice === letra;
                const isOfficial = !currentQuestion.anulada && currentQuestion.gabarito === letra;

                let rowClass =
                  'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800/80';
                let letterClass =
                  'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
                let statusLabel: React.ReactNode = null;

                if (isRevealed) {
                  if (isOfficial) {
                    rowClass =
                      'border-emerald-500 bg-emerald-50/80 text-emerald-950 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-100';
                    letterClass =
                      'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-600';
                    statusLabel = (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300 whitespace-nowrap">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {isSelected ? 'Sua escolha · Correta' : 'Gabarito Oficial'}
                      </span>
                    );
                  } else if (isSelected && !currentQuestion.anulada) {
                    rowClass =
                      'border-red-400 bg-red-50/80 text-red-950 dark:border-red-600 dark:bg-red-950/50 dark:text-red-100';
                    letterClass =
                      'border-red-600 bg-red-600 text-white dark:border-red-500 dark:bg-red-600';
                    statusLabel = (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-800 dark:text-red-300 whitespace-nowrap">
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        Sua escolha · Incorreta
                      </span>
                    );
                  }
                } else if (isSelected) {
                  rowClass =
                    'border-blue-700 bg-blue-50/70 text-slate-950 dark:border-blue-500 dark:bg-blue-950/60 dark:text-slate-50';
                  letterClass =
                    'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-600';
                }

                return (
                  <button
                    key={letra}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isRevealed}
                    onClick={() => handleSelectAlternativa(letra)}
                    className={`flex min-h-[48px] w-full items-start justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${rowClass}`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold ${letterClass}`}
                      >
                        {letra}
                      </span>
                      <span className="text-sm sm:text-[15px] leading-relaxed">
                        {currentQuestion.alternativas[letra]}
                      </span>
                    </div>
                    {statusLabel && <div className="shrink-0 pt-0.5">{statusLabel}</div>}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {LETRAS.map((letra) => {
                const isSelected = userChoice === letra;
                const isOfficial = !currentQuestion.anulada && currentQuestion.gabarito === letra;
                let bubbleStyle =
                  'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800';
                if (isRevealed) {
                  if (isOfficial) {
                    bubbleStyle = 'border-emerald-600 bg-emerald-600 text-white';
                  } else if (isSelected) {
                    bubbleStyle = 'border-red-600 bg-red-600 text-white';
                  }
                } else if (isSelected) {
                  bubbleStyle = 'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-600';
                }
                return (
                  <button
                    key={letra}
                    type="button"
                    disabled={isRevealed}
                    onClick={() => handleSelectAlternativa(letra)}
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-full border font-mono text-sm font-bold transition-colors ${bubbleStyle}`}
                  >
                    {letra}
                  </button>
                );
              })}
            </div>
          )}

          {/* Commentary Reveal */}
          {isRevealed && (
            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Comentário Oficial do Caderno
                  </span>
                  {speech.isSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isReadingComment) {
                          speech.stop();
                        } else {
                          const prefix = currentQuestion.anulada
                            ? 'Questão anulada pela banca.'
                            : `Gabarito oficial: alternativa ${currentQuestion.gabarito}.`;
                          speech.speakText(
                            `${prefix} Comentário: ${currentQuestion.comentario}`,
                            `${currentQuestion.id}-comment`,
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {isReadingComment ? (
                        <>
                          <Square className="h-3 w-3" aria-hidden="true" />
                          Parar
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3" aria-hidden="true" />
                          Ouvir Comentário
                        </>
                      )}
                    </button>
                  )}
                </div>
                <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {currentQuestion.anulada
                    ? 'Gabarito: ANULADA (X)'
                    : `Gabarito Oficial: ${currentQuestion.gabarito}`}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {currentQuestion.comentario}
              </p>
            </div>
          )}

          {/* Bottom Controls */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Anterior
              </button>
              <button
                type="button"
                disabled={currentIndex === sessionQuestions.length - 1}
                onClick={() =>
                  setCurrentIndex((prev) => Math.min(sessionQuestions.length - 1, prev + 1))
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Próxima
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isReviewMode && modoAtual === 'estudo' && !verificadas[currentQuestion.id] && (
                <button
                  type="button"
                  disabled={!userChoice && !currentQuestion.anulada}
                  onClick={handleVerificarAtual}
                  className="rounded-lg border border-blue-700 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-900/60"
                >
                  Verificar Resposta
                </button>
              )}

              {!isReviewMode && !showConfirmFinish && (
                <button
                  type="button"
                  onClick={() => {
                    if (answeredCount < sessionQuestions.length) {
                      setShowConfirmFinish(true);
                    } else {
                      void handleFinalizeSimulado();
                    }
                  }}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  Finalizar Simulado
                </button>
              )}
            </div>
          </div>

          {/* Inline Finish Confirmation */}
          {showConfirmFinish && !isReviewMode && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-100">
              <span>
                Você respondeu {answeredCount} de {sessionQuestions.length} questões. Deseja
                finalizar e calcular a nota agora?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowConfirmFinish(false)}
                  className="rounded-md border border-amber-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 dark:border-amber-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Continuar
                </button>
                <button
                  type="button"
                  disabled={savingResult}
                  onClick={() => void handleFinalizeSimulado()}
                  className="rounded-md bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {savingResult ? 'Salvando...' : 'Confirmar e Finalizar'}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right Zone: Control & Question Grid Deck */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Timer & Progress */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Clock className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                {tempoRestante !== null && !isReviewMode ? 'Tempo Restante' : 'Tempo Decorrido'}
              </div>
              {!isReviewMode && (
                <button
                  type="button"
                  onClick={() => setTimerPaused((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {timerPaused ? (
                    <>
                      <Play className="h-3 w-3" aria-hidden="true" />
                      Retomar
                    </>
                  ) : (
                    <>
                      <Pause className="h-3 w-3" aria-hidden="true" />
                      Pausar
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {tempoRestante !== null && !isReviewMode
                ? formatSeconds(tempoRestante)
                : formatSeconds(elapsedSeconds)}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400 tabular-nums">
              <div className="flex justify-between">
                <span>Respondidas</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {answeredCount} / {sessionQuestions.length}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Marcadas para revisão</span>
                <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                  {revisaoIds.length}
                </span>
              </div>
            </div>
          </div>

          {/* Question Grid */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Cartão de Questões
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Atalhos: A–E, ← →
              </span>
            </div>

            {groupedCartao.length > 1 ? (
              <div className="mt-4 space-y-4">
                {groupedCartao.map(({ disciplina, items }) => (
                  <div key={disciplina} className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      <span className="truncate">{disciplina}</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {items.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-5">
                      {items.map(({ q, idx }) => {
                        const isCurrent = idx === currentIndex;
                        const choice = respostas[q.id];
                        const checked = isReviewMode || Boolean(verificadas[q.id]);
                        const flagged = revisaoIds.includes(q.id);

                        let cellStyle =
                          'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800';
                        if (checked) {
                          if (q.anulada || q.gabarito === 'X') {
                            cellStyle =
                              'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200';
                          } else if (choice === q.gabarito) {
                            cellStyle =
                              'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200';
                          } else if (choice) {
                            cellStyle =
                              'border-red-400 bg-red-50 text-red-900 dark:border-red-600 dark:bg-red-950/60 dark:text-red-200';
                          }
                        } else if (choice) {
                          cellStyle =
                            'border-blue-600 bg-blue-50 font-semibold text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200';
                        }

                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => setCurrentIndex(idx)}
                            className={`relative flex h-9 items-center justify-center rounded-lg border font-mono text-xs tabular-nums transition-colors ${cellStyle} ${
                              isCurrent
                                ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-slate-100 dark:ring-offset-slate-900'
                                : ''
                            }`}
                          >
                            {idx + 1}
                            {flagged && (
                              <span
                                aria-label="Marcada para revisão"
                                className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-amber-500 dark:border-slate-900"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-5">
                {sessionQuestions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const choice = respostas[q.id];
                  const checked = isReviewMode || Boolean(verificadas[q.id]);
                  const flagged = revisaoIds.includes(q.id);

                  let cellStyle =
                    'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800';
                  if (checked) {
                    if (q.anulada || q.gabarito === 'X') {
                      cellStyle =
                        'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200';
                    } else if (choice === q.gabarito) {
                      cellStyle =
                        'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200';
                    } else if (choice) {
                      cellStyle =
                        'border-red-400 bg-red-50 text-red-900 dark:border-red-600 dark:bg-red-950/60 dark:text-red-200';
                    }
                  } else if (choice) {
                    cellStyle =
                      'border-blue-600 bg-blue-50 font-semibold text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200';
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`relative flex h-9 items-center justify-center rounded-lg border font-mono text-xs tabular-nums transition-colors ${cellStyle} ${
                        isCurrent
                          ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-slate-100 dark:ring-offset-slate-900'
                          : ''
                      }`}
                    >
                      {idx + 1}
                      {flagged && (
                        <span
                          aria-label="Marcada para revisão"
                          className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-amber-500 dark:border-slate-900"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <span>Azul: Respondida</span>
              <span>Verde: Correta</span>
              <span>Vermelho: Incorreta</span>
              <span>Âmbar: Revisão / Anulada</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
