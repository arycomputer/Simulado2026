import React, { useMemo } from 'react';
import { Eye, Trash2, Play, RotateCcw } from 'lucide-react';
import type { Disciplina, Prova, Questao, TentativaSimulado } from '../types.ts';
import type { SimuladoConfig } from './ProvasHomeView.tsx';

interface DesempenhoViewProps {
  provas: Prova[];
  questoes: Questao[];
  historico: TentativaSimulado[];
  favoritos: string[];
  onReviewAttempt: (attempt: TentativaSimulado) => void;
  onDeleteAttempt: (id: string) => Promise<void>;
  onStartSimulado: (config: SimuladoConfig) => void;
  onGoToProvas: () => void;
}

const DISCIPLINAS: Disciplina[] = [
  'Língua Portuguesa',
  'Matemática',
  'Informática Básica',
  'Conhecimentos Específicos',
  'Legislação Municipal',
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const DesempenhoView: React.FC<DesempenhoViewProps> = ({
  provas,
  questoes,
  historico,
  favoritos,
  onReviewAttempt,
  onDeleteAttempt,
  onStartSimulado,
  onGoToProvas,
}) => {
  const analytics = useMemo(() => {
    const qMap = new Map(questoes.map((q) => [q.id, q]));
    let totalRespondidas = 0;
    let totalAcertos = 0;

    const byDisciplina = new Map<Disciplina, { acertos: number; total: number }>();
    for (const d of DISCIPLINAS) {
      byDisciplina.set(d, { acertos: 0, total: 0 });
    }

    const wrongSet = new Set<string>();

    for (const attempt of historico) {
      totalRespondidas += attempt.totalQuestoes;
      totalAcertos += attempt.acertos;

      for (const qId of attempt.questaoIds) {
        const q = qMap.get(qId);
        if (!q) continue;
        const stat = byDisciplina.get(q.disciplina) || { acertos: 0, total: 0 };
        stat.total += 1;
        const resp = attempt.respostas[qId];
        if (q.anulada || q.gabarito === 'X') {
          stat.acertos += 1;
        } else if (resp === q.gabarito) {
          stat.acertos += 1;
        } else {
          wrongSet.add(qId);
        }
        byDisciplina.set(q.disciplina, stat);
      }
    }

    const mediaGeral =
      totalRespondidas > 0 ? Math.round((totalAcertos / totalRespondidas) * 1000) / 10 : 0;

    return {
      totalRespondidas,
      totalAcertos,
      mediaGeral,
      byDisciplina,
      wrongIds: Array.from(wrongSet),
    };
  }, [historico, questoes]);

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Desempenho e Histórico de Simulados
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Estatísticas acumuladas a partir das tentativas salvas em{' '}
            <code className="font-mono text-xs text-slate-800 dark:text-slate-200">
              data/database.json
            </code>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {analytics.wrongIds.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onStartSimulado({
                  titulo: `Caderno de Erros (${analytics.wrongIds.length} questões)`,
                  questaoIds: analytics.wrongIds,
                  modo: 'estudo',
                  formato: 'completo',
                  usarCronometro: false,
                  minutosLimite: Math.max(15, analytics.wrongIds.length * 3),
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Treinar Questões Erradas ({analytics.wrongIds.length})
            </button>
          )}
          {favoritos.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onStartSimulado({
                  titulo: `Treino de Favoritas (${favoritos.length} questões)`,
                  questaoIds: favoritos,
                  modo: 'estudo',
                  formato: 'completo',
                  usarCronometro: false,
                  minutosLimite: Math.max(15, favoritos.length * 3),
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Treinar Favoritas ({favoritos.length})
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Simulados Concluídos
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {historico.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Questões Resolvidas
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {analytics.totalRespondidas}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Média Geral de Acertos
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-blue-700 dark:text-blue-400 tabular-nums">
            {analytics.mediaGeral}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Questões Favoritadas
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {favoritos.length}
          </div>
        </div>
      </div>

      {historico.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Nenhum simulado concluído ainda
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Ao finalizar seu primeiro simulado, o sistema registrará sua pontuação por disciplina e
            disponibilizará a revisão detalhada aqui.
          </p>
          <button
            type="button"
            onClick={onGoToProvas}
            className="mt-5 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Iniciar Primeiro Simulado
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Disciplinas Breakdown */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Aproveitamento por Disciplina
            </h2>
            <div className="mt-5 space-y-4">
              {DISCIPLINAS.map((disc) => {
                const stat = analytics.byDisciplina.get(disc) || { acertos: 0, total: 0 };
                const pct = stat.total > 0 ? Math.round((stat.acertos / stat.total) * 100) : 0;
                return (
                  <div key={disc} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{disc}</span>
                      <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        {stat.total > 0 ? `${stat.acertos}/${stat.total} (${pct}%)` : 'Sem dados'}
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

            <div className="mt-8 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Cobertura das Provas Oficiais
              </h3>
              <div className="mt-3 space-y-2">
                {provas.map((p) => {
                  const tent = historico.filter((h) => h.titulo === p.titulo);
                  const best =
                    tent.length > 0 ? Math.max(...tent.map((t) => t.percentual)) : null;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400"
                    >
                      <span className="truncate pr-3">{p.titulo}</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums shrink-0">
                        {best !== null ? `${best}% (${tent.length}x)` : 'Pendente'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Attempts History Table */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Histórico de Tentativas
            </h2>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2.5 pr-4">Simulado</th>
                    <th className="py-2.5 pr-4">Data</th>
                    <th className="py-2.5 pr-4 text-right">Duração</th>
                    <th className="py-2.5 pr-4 text-right">Nota</th>
                    <th className="py-2.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {historico.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {item.titulo}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {item.acertos}/{item.totalQuestoes} acertos ·{' '}
                          {item.modo === 'estudo' ? 'Estudo' : 'Prova Real'}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {formatDate(item.criadoEm)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {formatDuration(item.duracaoSegundos)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        {item.percentual}%
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onReviewAttempt(item)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Revisar
                          </button>
                          <button
                            type="button"
                            aria-label={`Excluir tentativa ${item.titulo}`}
                            onClick={() => void onDeleteAttempt(item.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
