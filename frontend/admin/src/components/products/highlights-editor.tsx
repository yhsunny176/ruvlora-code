'use client';

import * as React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const PRESET_HIGHLIGHTS = [
  '100% Authentic Sealed Original Bottle',
  'Nationwide Cash on Delivery (BDT)',
  'Long-lasting 8–10h skin longevity',
  'Signature Luxury Gift Packaging Ready',
] as const;

export interface HighlightsEditorProps {
  features: string[];
  onChange: (nextFeatures: string[]) => void;
  disabled?: boolean | undefined;
}

export function HighlightsEditor({
  features,
  onChange,
  disabled = false,
}: HighlightsEditorProps): React.JSX.Element {
  const [draft, setDraft] = React.useState('');

  const addFeature = (text: string): void => {
    if (disabled) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    if (features.includes(trimmed)) {
      setDraft('');
      return;
    }
    onChange([...features, trimmed]);
    setDraft('');
  };

  const updateFeatureAt = (index: number, value: string): void => {
    if (disabled) return;
    const next = [...features];
    next[index] = value;
    onChange(next);
  };

  const removeFeatureAt = (index: number): void => {
    if (disabled) return;
    onChange(features.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2.5">
      {features.length > 0 ? (
        <ul className="space-y-2">
          {features.map((item, idx) => (
            <li key={idx} className="flex items-center gap-2">
              <Input
                aria-label={`Highlight ${idx + 1}`}
                value={item}
                disabled={disabled}
                onChange={(e) => updateFeatureAt(idx, e.target.value)}
                placeholder="Enter key selling highlight..."
              />
              {!disabled ? (
                <button
                  type="button"
                  aria-label={`Remove highlight ${idx + 1}`}
                  onClick={() => removeFeatureAt(idx)}
                  className="text-walnut hover:bg-status-danger-bg hover:text-status-danger-ink inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-transparent transition-colors duration-150"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {!disabled ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Input
              id="product-new-highlight"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addFeature(draft);
                }
              }}
              placeholder="Add key highlight (e.g. 100% Authentic Sealed Bottle)"
            />
            <Button type="button" variant="outline" size="md" onClick={() => addFeature(draft)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted text-[11px] font-medium">Presets:</span>
            {PRESET_HIGHLIGHTS.filter((p) => !features.includes(p)).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => addFeature(preset)}
                className="border-ledger bg-canvas text-walnut hover:border-amber hover:text-espresso inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2 py-0.5 text-[11px] transition-colors duration-150"
              >
                <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                <span>{preset}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
