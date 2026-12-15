import * as React from 'react';

export interface VariantInfoPanelProps {
  standardText: string | null;
  note: string | null;
}

/** "What you get": the type's standard text plus the variant note, as plain text. */
export function VariantInfoPanel({
  standardText,
  note,
}: VariantInfoPanelProps): React.JSX.Element | null {
  if (!standardText && !note) return null;
  return (
    <section
      aria-label="What you get"
      data-variant-info="true"
      className="bg-surface-subtle mt-5 rounded-[4px] px-4 py-3.5"
    >
      <h2 className="text-brand font-sans text-[13px] font-semibold">What you get</h2>
      {standardText ? (
        <p className="text-primary mt-1.5 font-sans text-[13.5px] leading-[1.55] whitespace-pre-line">
          {standardText}
        </p>
      ) : null}
      {note ? (
        <p
          data-variant-note="true"
          className="text-secondary mt-1.5 font-sans text-[13px] leading-[1.55] whitespace-pre-line"
        >
          {note}
        </p>
      ) : null}
    </section>
  );
}
