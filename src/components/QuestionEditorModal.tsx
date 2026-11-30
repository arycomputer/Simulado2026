import React, { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';
import type {
  AlternativaLetra,
  Disciplina,
  GabaritoLetra,
  Prova,
  Questao,
} from '../types.ts';

interface QuestionEditorModalProps {
  isOpen: boolean;
  question: Questao | null;
  provas: Prova[];
  defaultProvaId?: string;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    provaId: string;
    numero?: number;
    disciplina: Disciplina;
    gabarito: GabaritoLetra;
    enunciado: string;
    alternativas: Record<AlternativaLetra, string>;
    comentario: string;
  }) => Promise<void>;
}

const DISCIPLINAS: Disciplina[] = [
  'Língua Portuguesa',
  'Matemática',
  'Informática Básica',
  'Conhecimentos Específicos',
  'Legislação Municipal',
];

const GABARITOS: GabaritoLetra[] = ['A', 'B', 'C', 'D', 'E', 'X'];
const LETRAS: AlternativaLetra[] = ['A', 'B', 'C', 'D', 'E'];

export const QuestionEditorModal: React.FC<QuestionEditorModalProps> = ({
  isOpen,
  question,
  provas,
  defaultProvaId,
  onClose,
  onSave,
}) => {
  const [provaId, setProvaId] = useState<string>(defaultProvaId || provas[0]?.id || 'amparo-2023');
  const [disciplina, setDisciplina] = useState<Disciplina>('Conhecimentos Específicos');
  const [gabarito, setGabarito] = useState<GabaritoLetra>('A');
  const [enunciado, setEnunciado] = useState<string>('');
  const [alternativas, setAlternativas] = useState<Record<AlternativaLetra, string>>({
    A: '',
    B: '',
    C: '',
    D: '',
    E: '',
  });
  const [comentario, setComentario] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (question) {
        setProvaId(question.provaId);
        setDisciplina(question.disciplina);
        setGabarito(question.gabarito);
        setEnunciado(question.enunciado);
        setAlternativas({ ...question.alternativas });
        setComentario(question.comentario);
      } else {
        setProvaId(defaultProvaId || provas[0]?.id || 'amparo-2023');
        setDisciplina('Conhecimentos Específicos');
        setGabarito('A');
        setEnunciado('');
        setAlternativas({ A: '', B: '', C: '', D: '', E: '' });
        setComentario('');
      }
    }
  }, [isOpen, question, defaultProvaId, provas]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enunciado.trim()) {
      setError('Informe o enunciado da questão.');
      return;
    }
    const emptyAlt = LETRAS.find((l) => !alternativas[l].trim());
    if (emptyAlt) {
      setError(`Preencha o texto da alternativa ${emptyAlt}.`);
      return;
    }

    try {
      setSaving(true);
      await onSave({
        id: question?.id,
        provaId,
        numero: question?.numero,
        disciplina,
        gabarito,
        enunciado: enunciado.trim(),
        alternativas: {
          A: alternativas.A.trim(),
          B: alternativas.B.trim(),
          C: alternativas.C.trim(),
          D: alternativas.D.trim(),
          E: alternativas.E.trim(),
        },
        comentario: comentario.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar questão.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="editor-modal-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {question
                ? `Editar Questão ${String(question.numero).padStart(2, '0')} no Banco JSON`
                : 'Adicionar Nova Questão ao Banco JSON'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              As alterações são gravadas diretamente em data/database.json
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Prova
              </label>
              <select
                value={provaId}
                disabled={Boolean(question)}
                onChange={(e) => setProvaId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-800 dark:disabled:text-slate-400"
              >
                {provas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.titulo}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Disciplina
              </label>
              <select
                value={disciplina}
                onChange={(e) => setDisciplina(e.target.value as Disciplina)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {DISCIPLINAS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Gabarito Oficial
              </label>
              <select
                value={gabarito}
                onChange={(e) => setGabarito(e.target.value as GabaritoLetra)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {GABARITOS.map((g) => (
                  <option key={g} value={g}>
                    {g === 'X' ? 'X (Anulada)' : `Alternativa ${g}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Enunciado da Questão
            </label>
            <textarea
              rows={4}
              value={enunciado}
              onChange={(e) => setEnunciado(e.target.value)}
              placeholder="Digite o enunciado completo da questão..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Alternativas
            </span>
            {LETRAS.map((letra) => (
              <div key={letra} className="flex items-start gap-2.5">
                <span className="mt-2 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-slate-50 font-mono text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {letra}
                </span>
                <input
                  type="text"
                  value={alternativas[letra]}
                  onChange={(e) =>
                    setAlternativas((prev) => ({ ...prev, [letra]: e.target.value }))
                  }
                  placeholder={`Texto da alternativa ${letra}`}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Comentário / Resolução da Banca
            </label>
            <textarea
              rows={3}
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              placeholder="Explicação do gabarito oficial..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? 'Salvando...' : 'Salvar no JSON'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
