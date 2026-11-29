'use client';

import * as React from 'react';
import { Textarea } from '@/components/ui/textarea';

export interface HighlightsEditorProps {
  id?: string | undefined;
  features: string[];
  onChange: (nextFeatures: string[]) => void;
  disabled?: boolean | undefined;
  hasError?: boolean | undefined;
}

export function HighlightsEditor({
  id,
  features,
  onChange,
  disabled = false,
  hasError = false,
}: HighlightsEditorProps): React.JSX.Element {
  return (
    <Textarea
      id={id}
      rows={4}
      disabled={disabled}
      value={features.join('\n')}
      onChange={(e) => onChange(e.target.value.split('\n'))}
      placeholder={
        '100% Authentic Sealed Bottle\nLong-lasting winter projection\nCash on Delivery across Bangladesh'
      }
      aria-invalid={hasError}
      className={hasError ? 'border-btn-red' : undefined}
    />
  );
}
