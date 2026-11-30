import React from 'react';
import { X, Download } from 'lucide-react';

interface PdfViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPage?: number;
}

const PDF_URL = '/assets/aistudio/questoes-resolvidas-comentadas-avanca-sp_2fff433a.pdf';

export const PdfViewerModal: React.FC<PdfViewerModalProps> = ({
  isOpen,
  onClose,
  initialPage = 1,
}) => {
  if (!isOpen) return null;

  const srcWithPage = `${PDF_URL}#page=${initialPage}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-modal-title"
    >
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2
              id="pdf-modal-title"
              className="font-display text-base font-semibold text-slate-900 truncate"
            >
              Caderno Original de Questões Resolvidas e Comentadas (PDF)
            </h2>
            <p className="text-xs text-slate-500 truncate">
              Instituto Avança São Paulo · Área de Tecnologia da Informação · 210 questões
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href={PDF_URL}
              download="questoes-resolvidas-comentadas-avanca-sp.pdf"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Baixar PDF
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar visualizador de PDF"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100">
          <iframe
            title="Caderno de Questões Resolvidas e Comentadas Avança SP"
            src={srcWithPage}
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>
  );
};
