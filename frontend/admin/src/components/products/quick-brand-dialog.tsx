'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createBrand, slugifyText, type AdminBrandRecord } from '@/lib/admin-products-client';
import { ApiError } from '@/lib/query-client';

export interface QuickBrandDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (brand: AdminBrandRecord) => void;
}

export function QuickBrandDialog({
  isOpen,
  onClose,
  onCreated,
}: QuickBrandDialogProps): React.JSX.Element | null {
  const [name, setName] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [slugLocked, setSlugLocked] = React.useState(false);
  const [countryOfOrigin, setCountryOfOrigin] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const nameRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (isOpen) {
      setError(null);
      setTimeout(() => nameRef.current?.focus(), 20);
    }
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleNameChange = (nextName: string): void => {
    setName(nextName);
    if (!slugLocked) {
      setSlug(slugifyText(nextName));
    }
  };

  const handleSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    if (trimmedName.length < 2) {
      setError('Brand name must be at least 2 characters.');
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmedSlug)) {
      setError('Slug must be lowercase kebab-case (e.g. french-avenue).');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createBrand({
        name: trimmedName,
        slug: trimmedSlug,
        countryOfOrigin: countryOfOrigin.trim() || null,
        isActive: true,
      });
      setName('');
      setSlug('');
      setSlugLocked(false);
      setCountryOfOrigin('');
      onCreated(created);
      toast.success(`Brand "${created.name}" created.`);
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Unable to create brand. Please verify API connectivity.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-brand-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="bg-espresso/50 fixed inset-0" aria-hidden="true" onClick={onClose} />
      <div className="border-strong bg-paper shadow-popover relative z-10 w-full max-w-md rounded-lg border">
        <div className="border-ledger bg-linen flex items-center justify-between border-b px-5 py-3.5">
          <h2 id="quick-brand-title" className="text-espresso text-base font-semibold">
            Add Fragrance House / Brand
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="text-walnut hover:bg-paper hover:text-espresso inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-5">
          {error ? (
            <div
              role="alert"
              className="border-status-danger-border bg-status-danger-bg text-status-danger-ink rounded-md border px-3 py-2 text-xs font-medium"
            >
              {error}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="quick-brand-name" required>
              Brand Name
            </Label>
            <Input
              ref={nameRef}
              id="quick-brand-name"
              placeholder="e.g. French Avenue"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="quick-brand-slug" required>
              Brand Slug
            </Label>
            <Input
              id="quick-brand-slug"
              placeholder="e.g. french-avenue"
              value={slug}
              onChange={(e) => {
                setSlugLocked(true);
                setSlug(e.target.value);
              }}
              className="font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="quick-brand-country">Country of Origin (Optional)</Label>
            <Input
              id="quick-brand-country"
              placeholder="e.g. United Arab Emirates / France"
              value={countryOfOrigin}
              onChange={(e) => setCountryOfOrigin(e.target.value)}
            />
          </div>

          <div className="border-ledger flex items-center justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" size="md" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Create Brand'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
