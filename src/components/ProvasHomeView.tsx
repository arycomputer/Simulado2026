import React, { useMemo, useState } from 'react';
import { Play, FileText, SlidersHorizontal, BookOpen, CheckSquare } from 'lucide-react';
import type {
  Disciplina,
  FormatoExibicao,
  ModoSimulado,
  Prova,
  Questao,
  TentativaSimulado,
} from '../types.ts';

export interface SimuladoConfig {
  titulo: string;
  questaoIds: string[];
  modo: ModoSimulado;
  formato: FormatoExibicao;
  usarCronometro: boolean;
  minutosLimite: number;
}

interface ProvasHomeViewProps {
  provas: Prova[];
  questoes: Questao[];
  historico: TentativaSimulado[];
  favoritos: string[];
  onStartSimulado: (config: SimuladoConfig) => void;
  onOpenPdf: (page?: number) => void;
  onGoToQuestoes: (provaId?: string, disciplina?: 'Todas' | Disciplina) => void;
}

const TODAS_DISCIPLINAS: Disciplina[] = [
  'Língua Portuguesa',
  'Matemática',
  'Informática Básica',
  'Conhecimentos Específicos',
  'Legislação Municipal',
];

export const ProvasHomeView: React.FC<ProvasHomeViewProps> = ({
  provas,
  questoes,
  historico,
  favoritos,
  onStartSimulado,
  onOpenPdf,
  onGoToQuestoes,
}) => {
  const [selectedProvaIds, setSelectedProvaIds] = useState<string[]>(provas.map((p) => p.id));
  const [selectedDisciplinas, setSelectedDisciplinas] = useState<Disciplina[]>(TODAS_DISCIPLINAS);
  const [quantidade, setQuantidade] = useState<number>(20);
  const [modo, setModo] = useState<ModoSimulado>('estudo');
  const [formato, setFormato] = useState<FormatoExibicao>('completo');
  const [embaralhar, setEmbaralhar] = useState<boolean>(true);
  const [agruparPorMateria, setAgruparPorMateria] = useState<boolean>(true);
  const [usarCronometro, setUsarCronometro] = useState<boolean>(true);
  const [somenteFavoritas, setSomenteFavoritas] = useState<boolean>(false);

  const filteredPool = useMemo(() => {
    return questoes.filter((q) => {
      if (!selectedProvaIds.includes(q.provaId)) return false;
      if (!selectedDisciplinas.includes(q.disciplina)) return false;
      if (somenteFavoritas && !favoritos.includes(q.id)) return false;
      return true;
    });
  }, [questoes, selectedProvaIds, selectedDisciplinas, somenteFavoritas, favoritos]);

  const toggleProva = (id: string) => {
    setSelectedProvaIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleDisciplina = (disc: Disciplina) => {
    setSelectedDisciplinas((prev) =>
      prev.includes(disc) ? prev.filter((item) => item !== disc) : [...prev, disc],
    );
  };

  const handleStartCustom = () => {
    if (filteredPool.length === 0) return;
    const pool = [...filteredPool];
    if (embaralhar) {
      for (let i = pool.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }
    const count = quantidade === 0 ? pool.length : Math.min(quantidade, pool.length);
    const chosen = pool.slice(0, count);

    if (agruparPorMateria) {
      chosen.sort(
        (a, b) =>
          TODAS_DISCIPLINAS.indexOf(a.disciplina) - TODAS_DISCIPLINAS.indexOf(b.disciplina),
      );
    }

    const provaLabel =
      selectedProvaIds.length === provas.length
        ? 'Todas as Provas'
        : selectedProvaIds.length === 1
          ? provas.find((p) => p.id === selectedProvaIds[0])?.titulo || 'Prova Selecionada'
          : `${selectedProvaIds.length} Provas Selecionadas`;

    onStartSimulado({
      titulo: somenteFavoritas
        ? `Treino de Favoritas (${chosen.length} questões)`
        : `Simulado Personalizado — ${provaLabel}`,
      questaoIds: chosen.map((q) => q.id),
      modo,
      formato,
      usarCronometro,
      minutosLimite: Math.max(15, Math.round(chosen.length * 3)),
    });
  };

  const handleStartFullExam = (prova: Prova, chosenFormato: FormatoExibicao, chosenModo: ModoSimulado) => {
    const examQuestions = questoes
      .filter((q) => q.provaId === prova.id)
      .sort((a, b) => a.numero - b.numero);

    onStartSimulado({
      titulo: prova.titulo,
      questaoIds: examQuestions.map((q) => q.id),
      modo: chosenModo,
      formato: chosenFormato,
      usarCronometro: chosenModo === 'prova',
      minutosLimite: prova.totalQuestoes * 3,
    });
  };

  const getExamStats = (provaId: string) => {
    const examQuestions = questoes.filter((q) => q.provaId === provaId);
    const byDisc = new Map<Disciplina, number>();
    for (const q of examQuestions) {
      byDisc.set(q.disciplina, (byDisc.get(q.disciplina) || 0) + 1);
    }
    const matchingAttempts = historico.filter(
      (h) => h.titulo === provas.find((p) => p.id === provaId)?.titulo,
    );
    const bestScore =
      matchingAttempts.length > 0
        ? Math.max(...matchingAttempts.map((a) => a.percentual))
        : null;

    return {
      total: examQuestions.length,
      breakdown: Array.from(byDisc.entries()),
      attemptsCount: matchingAttempts.length,
      bestScore,
    };
  };

  const subjectSummaries = useMemo(() => {
    const provaNumMap = new Map(provas.map((p) => [p.id, p]));
    return TODAS_DISCIPLINAS.map((disc) => {
      const items = questoes
        .filter((q) => q.disciplina === disc)
        .sort((a, b) => {
          const pa = provaNumMap.get(a.provaId)?.numero ?? 99;
          const pb = provaNumMap.get(b.provaId)?.numero ?? 99;
          if (pa !== pb) return pa - pb;
          return a.numero - b.numero;
        });

      const byProva = provas
        .map((p) => ({
          prova: p,
          count: items.filter((q) => q.provaId === p.id).length,
        }))
        .filter((entry) => entry.count > 0);

      const anuladasCount = items.filter((q) => q.anulada).length;

      return {
        disciplina: disc,
        items,
        byProva,
        anuladasCount,
      };
    }).filter((s) => s.items.length > 0);
  }, [provas, questoes]);

  const handleStartDisciplina = (disc: Disciplina, items: Questao[]) => {
    if (items.length === 0) return;
    onStartSimulado({
      titulo: `Treino por Matéria — ${disc}`,
      questaoIds: items.map((q) => q.id),
      modo: 'estudo',
      formato: 'completo',
      usarCronometro: false,
      minutosLimite: Math.max(15, items.length * 3),
    });
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-12 px-4 py-8 sm:px-6 lg:py-10">
      {/* Hero + Custom Simulator Configurator */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col justify-between space-y-6 lg:col-span-5">
          <div className="space-y-4">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              Instituto Avança São Paulo · Área de Tecnologia da Informação
            </p>
            <h1
              className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Simulador de Provas e Questões Comentadas
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Treine com todas as {questoes.length} questões oficiais distribuídas em {provas.length}{' '}
              concursos públicos recentes, com gabarito oficial comentado, leitura por voz em PT-BR e
              banco persistente em JSON.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-6 dark:border-slate-800">
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {provas.length}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Provas Oficiais</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {questoes.length}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Questões no JSON</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {historico.length}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Simulados Feitos</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenPdf(1)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FileText className="h-4 w-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
              Abrir Caderno PDF Original
            </button>
            <button
              type="button"
              onClick={() => onGoToQuestoes()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <BookOpen className="h-4 w-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
              Explorar Banco JSON
            </button>
          </div>
        </div>

        {/* Custom Simulator Builder */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-7 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <SlidersHorizontal
                className="h-4 w-4 text-blue-700 dark:text-blue-400"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Montar Simulado Personalizado
              </h2>
            </div>
            <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
              {filteredPool.length} disponíveis
            </span>
          </div>

          <div className="mt-5 space-y-5">
            {/* Provas Filter */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Provas incluídas
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedProvaIds(
                      selectedProvaIds.length === provas.length ? [] : provas.map((p) => p.id),
                    )
                  }
                  className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  {selectedProvaIds.length === provas.length
                    ? 'Desmarcar todas'
                    : 'Selecionar todas'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {provas.map((p) => {
                  const active = selectedProvaIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleProva(p.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {p.numero}. {p.titulo.split(' — ')[0]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Disciplinas Filter */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Disciplinas
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedDisciplinas(
                      selectedDisciplinas.length === TODAS_DISCIPLINAS.length
                        ? []
                        : TODAS_DISCIPLINAS,
                    )
                  }
                  className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  {selectedDisciplinas.length === TODAS_DISCIPLINAS.length
                    ? 'Limpar seleção'
                    : 'Selecionar todas'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {TODAS_DISCIPLINAS.map((disc) => {
                  const active = selectedDisciplinas.includes(disc);
                  return (
                    <button
                      key={disc}
                      type="button"
                      onClick={() => toggleDisciplina(disc)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {disc}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Parameters Row */}
            <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 dark:border-slate-800 sm:grid-cols-3">
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Quantidade
                </span>
                <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                  {[10, 20, 40, 0].map((qtd) => (
                    <button
                      key={qtd}
                      type="button"
                      onClick={() => setQuantidade(qtd)}
                      className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors tabular-nums ${
                        quantidade === qtd
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {qtd === 0 ? 'Todas' : qtd}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Correção
                </span>
                <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setModo('estudo')}
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                      modo === 'estudo'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    Estudo
                  </button>
                  <button
                    type="button"
                    onClick={() => setModo('prova')}
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                      modo === 'prova'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    Prova Real
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Formato
                </span>
                <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setFormato('completo')}
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                      formato === 'completo'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    Completo
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormato('cartao')}
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                      formato === 'cartao'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    Cartão PDF
                  </button>
                </div>
              </div>
            </div>

            {/* Extra toggles & CTA */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={embaralhar}
                    onChange={(e) => setEmbaralhar(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 dark:border-slate-600 dark:bg-slate-950"
                  />
                  Embaralhar ordem
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={agruparPorMateria}
                    onChange={(e) => setAgruparPorMateria(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 dark:border-slate-600 dark:bg-slate-950"
                  />
                  Agrupar por matéria
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={usarCronometro}
                    onChange={(e) => setUsarCronometro(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 dark:border-slate-600 dark:bg-slate-950"
                  />
                  Cronômetro regressivo
                </label>
                {favoritos.length > 0 && (
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={somenteFavoritas}
                      onChange={(e) => setSomenteFavoritas(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 dark:border-slate-600 dark:bg-slate-950"
                    />
                    Somente favoritas ({favoritos.length})
                  </label>
                )}
              </div>

              <button
                type="button"
                disabled={filteredPool.length === 0}
                onClick={handleStartCustom}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300 dark:bg-blue-600 dark:hover:bg-blue-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 whitespace-nowrap"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Iniciar Simulado
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Questions Grouped by Subject */}
      <section className="space-y-5 border-t border-slate-200 pt-10 dark:border-slate-800">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Questões Agrupadas por Matéria
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Estude blocos temáticos reunindo todas as provas do caderno em cada disciplina.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onGoToQuestoes('todas', 'Todas')}
            className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400 whitespace-nowrap"
          >
            Ver todas agrupadas no banco
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {subjectSummaries.map(({ disciplina, items, byProva, anuladasCount }) => (
            <article
              key={disciplina}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    {disciplina}
                  </h3>
                  <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-400 tabular-nums shrink-0">
                    {items.length} questões
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>{byProva.length} provas</span>
                  {anuladasCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-amber-700 dark:text-amber-400">
                        {anuladasCount} anulada
                      </span>
                    </>
                  )}
                </div>

                <div className="space-y-1 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  {byProva.map(({ prova, count }) => (
                    <div
                      key={prova.id}
                      className="flex items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400"
                    >
                      <span className="truncate">
                        Prova {String(prova.numero).padStart(2, '0')} · {prova.titulo.split(' — ')[0]}
                      </span>
                      <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums shrink-0">
                        {count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleStartDisciplina(disciplina, items)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Simular Matéria
                </button>
                <button
                  type="button"
                  onClick={() => onGoToQuestoes('todas', disciplina)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  Ver no Banco
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Catalog of the 5 Official Exams */}
      <section className="space-y-5 border-t border-slate-200 pt-10 dark:border-slate-800">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Provas Contempladas no Caderno
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Selecione uma prova completa na ordem oficial ou treine no modo cartão-resposta.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {provas.map((prova) => {
            const stats = getExamStats(prova.id);
            return (
              <article
                key={prova.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Prova {String(prova.numero).padStart(2, '0')} · {prova.edital}
                    </span>
                    {stats.bestScore !== null && (
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        Melhor: {stats.bestScore}%
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {prova.titulo}
                    </h3>
                    <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                      Cargo: {prova.cargo}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{stats.total} questões</span>
                    {prova.questoesAnuladas > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-amber-700 dark:text-amber-400">
                          {prova.questoesAnuladas} anulada (Q35)
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{prova.banca}</span>
                  </div>

                  <div className="space-y-1 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {stats.breakdown.map(([disc, count]) => (
                      <div
                        key={disc}
                        className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400"
                      >
                        <span>{disc}</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                          {count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleStartFullExam(prova, 'completo', 'estudo')}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Simular Completa
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartFullExam(prova, 'cartao', 'prova')}
                    title="Preencher cartão-resposta acompanhando a prova impressa/PDF"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    Cartão
                  </button>
                  <button
                    type="button"
                    onClick={() => onGoToQuestoes(prova.id)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    Ver Lista
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
