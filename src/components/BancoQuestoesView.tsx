import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  FileText,
  Play,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import type { AlternativaLetra, Disciplina, Prova, Questao } from '../types.ts';
import type { SimuladoConfig } from './ProvasHomeView.tsx';
import { FormattedText } from './FormattedText.tsx';

interface BancoQuestoesViewProps {
  provas: Prova[];
  questoes: Questao[];
  favoritos: string[];
  initialProvaFilter?: string;
  onToggleFavorito: (questaoId: string) => void;
  onEditQuestion: (questao: Questao) => void;
  onAddQuestion: () => void;
  onStartSimulado: (config: SimuladoConfig) => void;
  onImportDatabase: (jsonData: unknown) => Promise<void>;
  onOpenPdf: (page?: number) => void;
}

const DISCIPLINAS: ('Todas' | Disciplina)[] = [
  'Todas',
  'Língua Portuguesa',
  'Matemática',
  'Informática Básica',
  'Conhecimentos Específicos',
  'Legislação Municipal',
];

const LETRAS: AlternativaLetra[] = ['A', 'B', 'C', 'D', 'E'];

export const BancoQuestoesView: React.FC<BancoQuestoesViewProps> = ({
  provas,
  questoes,
  favoritos,
  initialProvaFilter = 'todas',
  onToggleFavorito,
  onEditQuestion,
  onAddQuestion,
  onStartSimulado,
  onImportDatabase,
  onOpenPdf,
}) => {
  const [search, setSearch] = useState('');
  const [provaFilter, setProvaFilter] = useState<string>(initialProvaFilter);
  const [disciplinaFilter, setDisciplinaFilter] = useState<'Todas' | Disciplina>('Todas');
  const [somenteFavoritas, setSomenteFavoritas] = useState(false);
  const [somenteAnuladas, setSomenteAnuladas] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [visibleLimit, setVisibleLimit] = useState(25);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const provaMap = useMemo(() => new Map(provas.map((p) => [p.id, p])), [provas]);

  const filtered = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return questoes.filter((item) => {
      if (provaFilter !== 'todas' && item.provaId !== provaFilter) return false;
      if (disciplinaFilter !== 'Todas' && item.disciplina !== disciplinaFilter) return false;
      if (somenteFavoritas && !favoritos.includes(item.id)) return false;
      if (somenteAnuladas && !item.anulada) return false;

      if (qLower) {
        const haystack = [
          item.enunciado,
          item.comentario,
          item.disciplina,
          `questao ${item.numero}`,
          `q${item.numero}`,
          item.alternativas.A,
          item.alternativas.B,
          item.alternativas.C,
          item.alternativas.D,
          item.alternativas.E,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(qLower)) return false;
      }
      return true;
    });
  }, [questoes, provaFilter, disciplinaFilter, somenteFavoritas, somenteAnuladas, search, favoritos]);

  const visibleItems = filtered.slice(0, visibleLimit);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      await onImportDatabase(parsed);
      setImportMessage('Banco JSON importado e salvo com sucesso.');
    } catch (err) {
      setImportMessage(
        err instanceof Error ? err.message : 'Erro ao importar arquivo JSON.',
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-8 sm:px-6">
      {/* Header & JSON DB Actions */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Banco de Questões e Database JSON
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Consulte, filtre, edite ou exporte todas as {questoes.length} questões persistidas em{' '}
            <code className="font-mono text-xs text-slate-800">data/database.json</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onAddQuestion}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Nova Questão
          </button>
          <a
            href="/api/export"
            download="avancasim-database.json"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Exportar JSON
          </a>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Importar JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
        </div>
      </div>

      {importMessage && (
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800">
          <span>{importMessage}</span>
          <button
            type="button"
            onClick={() => setImportMessage(null)}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleLimit(25);
              }}
              placeholder="Buscar por assunto, comando, regra gramatical ou comentário..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <select
              aria-label="Filtrar por prova"
              value={provaFilter}
              onChange={(e) => {
                setProvaFilter(e.target.value);
                setVisibleLimit(25);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="todas">Todas as Provas ({questoes.length})</option>
              {provas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.numero}. {p.titulo}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() =>
                onStartSimulado({
                  titulo: `Treino Filtrado (${filtered.length} questões)`,
                  questaoIds: filtered.map((q) => q.id),
                  modo: 'estudo',
                  formato: 'completo',
                  usarCronometro: false,
                  minutosLimite: Math.max(15, filtered.length * 3),
                })
              }
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Treinar ({filtered.length})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap gap-1.5">
            {DISCIPLINAS.map((disc) => (
              <button
                key={disc}
                type="button"
                onClick={() => {
                  setDisciplinaFilter(disc);
                  setVisibleLimit(25);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  disciplinaFilter === disc
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {disc}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-700">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={somenteFavoritas}
                onChange={(e) => setSomenteFavoritas(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Favoritas ({favoritos.length})
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={somenteAnuladas}
                onChange={(e) => setSomenteAnuladas(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Anuladas
            </label>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
        <span>
          Exibindo {visibleItems.length} de {filtered.length} questões encontradas
        </span>
      </div>

      {/* Questions List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-800">
            Nenhuma questão corresponde aos filtros selecionados.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setProvaFilter('todas');
              setDisciplinaFilter('Todas');
              setSomenteFavoritas(false);
              setSomenteAnuladas(false);
            }}
            className="mt-3 text-xs font-semibold text-blue-700 hover:underline"
          >
            Limpar todos os filtros
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((q) => {
            const prova = provaMap.get(q.provaId);
            const isExpanded = Boolean(expandedIds[q.id]);
            const isFav = favoritos.includes(q.id);

            return (
              <article
                key={q.id}
                className="rounded-xl border border-slate-200 bg-white transition-colors"
              >
                <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        Questão {String(q.numero).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{prova?.titulo || q.provaId}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-blue-700">{q.disciplina}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono font-semibold ${
                          q.anulada ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {q.anulada ? 'ANULADA (X)' : `Gabarito: ${q.gabarito}`}
                      </span>
                      {q.customizada && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-600 font-medium">Editada no JSON</span>
                        </>
                      )}
                    </div>

                    <FormattedText
                      text={q.enunciado}
                      className="text-sm text-slate-800"
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFavorito(q.id)}
                      aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar questão'}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                        isFav
                          ? 'border-blue-300 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      <Bookmark
                        className={`h-4 w-4 ${isFav ? 'fill-blue-700' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditQuestion(q)}
                      aria-label="Editar questão"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPdf(q.paginaPdf)}
                      aria-label={`Abrir PDF na página ${q.paginaPdf}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50"
                    >
                      <FileText className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleExpand(q.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                    >
                      {isExpanded ? (
                        <>
                          Ocultar
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Ver Resposta
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="space-y-4 border-t border-slate-200 bg-slate-50/50 px-5 py-4">
                    <div className="space-y-1.5">
                      {LETRAS.map((letra) => {
                        const isCorrect = !q.anulada && q.gabarito === letra;
                        return (
                          <div
                            key={letra}
                            className={`flex items-start gap-2.5 rounded-lg px-3 py-2 text-xs sm:text-sm ${
                              isCorrect
                                ? 'border border-emerald-300 bg-emerald-50 font-medium text-emerald-950'
                                : 'text-slate-700'
                            }`}
                          >
                            <span className="font-mono font-semibold">{letra})</span>
                            <span>{q.alternativas[letra]}</span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="border-t border-slate-200 pt-3">
                      <div className="text-xs font-semibold text-slate-900">
                        Comentário Oficial (Pág. {q.paginaPdf} do PDF)
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-slate-700">
                        {q.comentario}
                      </p>
                    </div>
                  </div>
                )}
              </article>
            );
          })}

          {visibleLimit < filtered.length && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 25)}
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
              >
                Carregar mais questões ({filtered.length - visibleLimit} restantes)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
