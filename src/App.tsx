/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import type {
  AlternativaLetra,
  DatabasePayload,
  Disciplina,
  GabaritoLetra,
  Questao,
  TentativaSimulado,
} from './types.ts';
import { TopBar, type AppView, type ThemeMode } from './components/TopBar.tsx';
import { ProvasHomeView, type SimuladoConfig } from './components/ProvasHomeView.tsx';
import { SimuladorView } from './components/SimuladorView.tsx';
import { BancoQuestoesView } from './components/BancoQuestoesView.tsx';
import { DesempenhoView } from './components/DesempenhoView.tsx';
import { PdfViewerModal } from './components/PdfViewerModal.tsx';
import { QuestionEditorModal } from './components/QuestionEditorModal.tsx';
import { useSpeechPtBr } from './hooks/useSpeechPtBr.ts';

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem('avancasim-theme');
    if (saved === 'dark' || saved === 'light') return saved;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export default function App() {
  const [db, setDb] = useState<DatabasePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [activeView, setActiveView] = useState<AppView>('provas');
  const [activeConfig, setActiveConfig] = useState<SimuladoConfig | null>(null);
  const [reviewAttempt, setReviewAttempt] = useState<TentativaSimulado | null>(null);
  const [questoesProvaFilter, setQuestoesProvaFilter] = useState<string>('todas');
  const [questoesDisciplinaFilter, setQuestoesDisciplinaFilter] = useState<'Todas' | Disciplina>(
    'Todas',
  );

  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfPage, setPdfPage] = useState(1);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Questao | null>(null);

  const speech = useSpeechPtBr();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('avancasim-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const fetchDatabase = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const res = await fetch('/api/db');
      if (!res.ok) {
        throw new Error('Não foi possível carregar o banco JSON de questões.');
      }
      const data = (await res.json()) as DatabasePayload;
      setDb(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao conectar ao servidor.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDatabase();
  }, [fetchDatabase]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleStartSimulado = (config: SimuladoConfig) => {
    speech.stop();
    setReviewAttempt(null);
    setActiveConfig(config);
    setActiveView('simulador');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickStart = () => {
    if (!db || db.questoes.length === 0) return;
    const pool = [...db.questoes].sort(() => Math.random() - 0.5).slice(0, 20);
    handleStartSimulado({
      titulo: 'Simulado Geral — 20 Questões Aleatórias',
      questaoIds: pool.map((q) => q.id),
      modo: 'estudo',
      formato: 'completo',
      usarCronometro: true,
      minutosLimite: 60,
    });
  };

  const handleFinishAttempt = async (tentativa: TentativaSimulado) => {
    const res = await fetch('/api/simulados', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tentativa),
    });
    if (!res.ok) {
      throw new Error('Erro ao salvar tentativa no banco JSON.');
    }
    const saved = (await res.json()) as TentativaSimulado;
    setDb((prev) => {
      if (!prev) return prev;
      const exists = prev.historico.some((h) => h.id === saved.id);
      return {
        ...prev,
        historico: exists
          ? prev.historico.map((h) => (h.id === saved.id ? saved : h))
          : [saved, ...prev.historico],
      };
    });
  };

  const handleDeleteAttempt = async (id: string) => {
    const res = await fetch(`/api/simulados/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setDb((prev) =>
        prev ? { ...prev, historico: prev.historico.filter((h) => h.id !== id) } : prev,
      );
    }
  };

  const handleToggleFavorito = async (questaoId: string) => {
    const res = await fetch(`/api/favoritos/${encodeURIComponent(questaoId)}`, {
      method: 'POST',
    });
    if (res.ok) {
      const data = (await res.json()) as { favoritos: string[] };
      setDb((prev) => (prev ? { ...prev, favoritos: data.favoritos } : prev));
    }
  };

  const handleSaveQuestion = async (payload: {
    id?: string;
    provaId: string;
    numero?: number;
    disciplina: Disciplina;
    gabarito: GabaritoLetra;
    enunciado: string;
    alternativas: Record<AlternativaLetra, string>;
    comentario: string;
  }) => {
    if (payload.id) {
      const res = await fetch(`/api/questoes/${encodeURIComponent(payload.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error('Falha ao atualizar questão no banco JSON.');
      }
      const updated = (await res.json()) as Questao;
      setDb((prev) =>
        prev
          ? {
              ...prev,
              questoes: prev.questoes.map((q) => (q.id === updated.id ? updated : q)),
            }
          : prev,
      );
    } else {
      const res = await fetch('/api/questoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error('Falha ao criar questão no banco JSON.');
      }
      await fetchDatabase();
    }
  };

  const handleImportDatabase = async (jsonData: unknown) => {
    const res = await fetch('/api/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsonData),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || 'Erro ao importar arquivo JSON.');
    }
    const nextDb = (await res.json()) as DatabasePayload;
    setDb(nextDb);
  };

  const handleOpenPdf = (page = 1) => {
    setPdfPage(page);
    setPdfModalOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors duration-150 dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        activeView={activeView}
        onNavigate={(view) => {
          speech.stop();
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onQuickStart={handleQuickStart}
        hasActiveSimulado={Boolean(activeConfig || reviewAttempt)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="flex-1">
        {loading ? (
          <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-10 sm:px-6">
            <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800 lg:col-span-5" />
              <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800 lg:col-span-7" />
            </div>
          </div>
        ) : loadError || !db ? (
          <div className="mx-auto max-w-[680px] px-4 py-16 text-center">
            <div className="rounded-xl border border-red-200 bg-white p-8 dark:border-red-900/60 dark:bg-slate-900">
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                Erro ao carregar o banco de questões
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{loadError}</p>
              <button
                type="button"
                onClick={() => void fetchDatabase()}
                className="mt-5 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Tentar novamente
              </button>
            </div>
          </div>
        ) : (
          <>
            {activeView === 'provas' && (
              <ProvasHomeView
                provas={db.provas}
                questoes={db.questoes}
                historico={db.historico}
                favoritos={db.favoritos}
                onStartSimulado={handleStartSimulado}
                onOpenPdf={handleOpenPdf}
                onGoToQuestoes={(provaId, disciplina) => {
                  speech.stop();
                  setQuestoesProvaFilter(provaId || 'todas');
                  setQuestoesDisciplinaFilter(disciplina || 'Todas');
                  setActiveView('questoes');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeView === 'simulador' && (
              <SimuladorView
                config={activeConfig}
                reviewAttempt={reviewAttempt}
                provas={db.provas}
                questoes={db.questoes}
                favoritos={db.favoritos}
                speech={speech}
                onToggleFavorito={(id) => void handleToggleFavorito(id)}
                onFinishAttempt={handleFinishAttempt}
                onStartSimulado={handleStartSimulado}
                onEditQuestion={(q) => {
                  setEditingQuestion(q);
                  setEditorOpen(true);
                }}
                onOpenPdf={handleOpenPdf}
                onGoToProvas={() => setActiveView('provas')}
                onClearActive={() => {
                  speech.stop();
                  setActiveConfig(null);
                  setReviewAttempt(null);
                }}
              />
            )}

            {activeView === 'questoes' && (
              <BancoQuestoesView
                key={`${questoesProvaFilter}-${questoesDisciplinaFilter}`}
                provas={db.provas}
                questoes={db.questoes}
                favoritos={db.favoritos}
                speech={speech}
                initialProvaFilter={questoesProvaFilter}
                initialDisciplinaFilter={questoesDisciplinaFilter}
                onToggleFavorito={(id) => void handleToggleFavorito(id)}
                onEditQuestion={(q) => {
                  setEditingQuestion(q);
                  setEditorOpen(true);
                }}
                onAddQuestion={() => {
                  setEditingQuestion(null);
                  setEditorOpen(true);
                }}
                onStartSimulado={handleStartSimulado}
                onImportDatabase={handleImportDatabase}
                onOpenPdf={handleOpenPdf}
              />
            )}

            {activeView === 'desempenho' && (
              <DesempenhoView
                provas={db.provas}
                questoes={db.questoes}
                historico={db.historico}
                favoritos={db.favoritos}
                onReviewAttempt={(attempt) => {
                  speech.stop();
                  setActiveConfig(null);
                  setReviewAttempt(attempt);
                  setActiveView('simulador');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onDeleteAttempt={handleDeleteAttempt}
                onStartSimulado={handleStartSimulado}
                onGoToProvas={() => setActiveView('provas')}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 dark:text-slate-400 sm:px-6">
          <span>
            AvançaSim · Caderno de Questões Resolvidas e Comentadas (Instituto Avança São Paulo — TI)
          </span>
          <button
            type="button"
            onClick={() => handleOpenPdf(1)}
            className="font-medium text-slate-700 hover:text-slate-900 hover:underline dark:text-slate-300 dark:hover:text-slate-100"
          >
            Consultar PDF Original
          </button>
        </div>
      </footer>

      <PdfViewerModal
        isOpen={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        initialPage={pdfPage}
      />

      {db && (
        <QuestionEditorModal
          isOpen={editorOpen}
          question={editingQuestion}
          provas={db.provas}
          defaultProvaId={questoesProvaFilter !== 'todas' ? questoesProvaFilter : undefined}
          onClose={() => setEditorOpen(false)}
          onSave={handleSaveQuestion}
        />
      )}
    </div>
  );
}
