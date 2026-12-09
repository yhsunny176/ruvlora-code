'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useProductWorkspace } from '@/components/products/product-workspace-provider';

export function TabSeo(): React.JSX.Element {
  const {
    state,
    isReadOnly,
    isSaving,
    savingIntent,
    setSlugLocked,
    updateState,
    resetFields,
    saveDraft,
    goToTab,
  } = useProductWorkspace();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* On Page SEO (matching screen-2.jpg) */}
        <section className="border-ledger bg-paper flex flex-col justify-between rounded-xl border p-6">
          <div className="space-y-4">
            <h2 className="text-espresso text-lg font-semibold">On Page SEO</h2>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="seo-meta-title" required>
                  Meta Title
                </Label>
                <span className="text-muted font-mono text-xs">{state.metaTitle.length}/60</span>
              </div>
              <Input
                id="seo-meta-title"
                disabled={isReadOnly}
                value={state.metaTitle}
                onChange={(e) => updateState((prev) => ({ ...prev, metaTitle: e.target.value }))}
                placeholder="e.g. Buy Liquid Brun EDP in Bangladesh — Ruvlora"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="seo-meta-description" required>
                  Meta Description
                </Label>
                <span className="text-muted font-mono text-xs">
                  {state.metaDescription.length}/160
                </span>
              </div>
              <Textarea
                id="seo-meta-description"
                rows={3}
                disabled={isReadOnly}
                value={state.metaDescription}
                onChange={(e) =>
                  updateState((prev) => ({ ...prev, metaDescription: e.target.value }))
                }
                placeholder="Search result snippet"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="seo-url-slug" required>
                URL Slug
              </Label>
              <Input
                id="seo-url-slug"
                disabled={isReadOnly}
                value={state.slug}
                onChange={(e) => {
                  setSlugLocked(true);
                  updateState((prev) => ({ ...prev, slug: e.target.value.toLowerCase() }));
                }}
                placeholder="URL Slug"
                className="font-mono text-xs"
              />
            </div>
          </div>

          {!isReadOnly ? (
            <div className="flex items-center justify-end gap-2.5 pt-6">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={isSaving}
                onClick={() => resetFields({ metaTitle: '', metaDescription: '' })}
              >
                Clear All
              </Button>
              <Button
                type="button"
                variant="save"
                size="md"
                disabled={isSaving}
                onClick={() => void saveDraft()}
              >
                {savingIntent === 'draft' ? 'Saving...' : 'Save'}
              </Button>
            </div>
          ) : null}
        </section>
      </div>

      {/* Bottom Right Next CTA */}
      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="primary" size="lg" onClick={() => goToTab('variants')}>
          Next
        </Button>
      </div>
    </div>
  );
}
