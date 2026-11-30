import React from 'react';

interface FormattedTextProps {
  text: string;
  className?: string;
}

export const FormattedText: React.FC<FormattedTextProps> = ({ text, className = '' }) => {
  const blocks = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className={`space-y-3 ${className}`}>
      {blocks.map((block, idx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3).replace(/^[a-zA-Z]+\n/, '');
          return (
            <pre
              key={idx}
              className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 px-4 py-3 font-mono text-xs sm:text-sm leading-relaxed text-slate-100 dark:border-slate-700 dark:bg-slate-950"
            >
              <code>{inner.trim()}</code>
            </pre>
          );
        }

        const lines = block.split('\n');
        return (
          <div key={idx} className="space-y-1.5">
            {lines.map((line, lineIdx) => {
              if (!line.trim()) return null;
              const inlineParts = line.split(/(`[^`]+`)/g);
              return (
                <p key={lineIdx} className="leading-relaxed">
                  {inlineParts.map((part, pIdx) => {
                    if (part.startsWith('`') && part.endsWith('`')) {
                      return (
                        <code
                          key={pIdx}
                          className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[0.88em] text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        >
                          {part.slice(1, -1)}
                        </code>
                      );
                    }
                    return <React.Fragment key={pIdx}>{part}</React.Fragment>;
                  })}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
