'use client';

import * as React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useProductWorkspace } from '@/components/products/product-workspace-provider';

export function TabFaq(): React.JSX.Element {
  const { state, isReadOnly, isSaving, savingIntent, updateState, saveDraft, goToTab } =
    useProductWorkspace();

  const [editingLocalId, setEditingLocalId] = React.useState<string | null>(null);
  const [question, setQuestion] = React.useState('');
  const [answer, setAnswer] = React.useState('');
  const [faqError, setFaqError] = React.useState<string | null>(null);

  const handleAddOrUpdateFaq = (): void => {
    if (isReadOnly) return;
    setFaqError(null);
    const q = question.trim();
    const a = answer.trim();
    if (q.length < 3 || a.length < 3) {
      setFaqError('Enter both a Question and an Answer (minimum 3 characters each).');
      return;
    }

    if (editingLocalId) {
      updateState((prev) => ({
        ...prev,
        faqs: prev.faqs.map((item) =>
          item.localId === editingLocalId ? { ...item, question: q, answer: a } : item,
        ),
      }));
      setEditingLocalId(null);
    } else {
      updateState((prev) => ({
        ...prev,
        faqs: [
          ...prev.faqs,
          {
            localId: `faq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            question: q,
            answer: a,
            sortOrder: prev.faqs.length,
            isActive: true,
          },
        ],
      }));
    }

    setQuestion('');
    setAnswer('');
  };

  const handleEdit = (localId: string): void => {
    const found = state.faqs.find((f) => f.localId === localId);
    if (!found) return;
    setEditingLocalId(localId);
    setQuestion(found.question);
    setAnswer(found.answer);
    setFaqError(null);
  };

  const handleDelete = (localId: string): void => {
    if (isReadOnly) return;
    updateState((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((f) => f.localId !== localId),
    }));
    if (editingLocalId === localId) {
      setEditingLocalId(null);
      setQuestion('');
      setAnswer('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-ledger bg-paper space-y-5 rounded-xl border p-6 sm:p-8">
        <h2 className="text-espresso text-lg font-semibold">FAQ&apos;s</h2>

        {/* FAQ Table matching screen-5.jpg */}
        <div className="border-ledger overflow-hidden rounded-lg border">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-ledger bg-linen/70 text-espresso border-b text-xs font-semibold">
                <th className="w-14 px-4 py-3">Sl.</th>
                <th className="px-4 py-3">Question</th>
                <th className="px-4 py-3">Answer</th>
                <th className="w-28 px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-ledger divide-y">
              {state.faqs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-muted px-4 py-8 text-center text-xs">
                    No FAQs added yet. Add common questions about authenticity, longevity, or COD
                    delivery below.
                  </td>
                </tr>
              ) : (
                state.faqs.map((faq, idx) => (
                  <tr key={faq.localId} className="hover:bg-linen/40">
                    <td className="text-walnut px-4 py-3 font-mono text-xs">{idx + 1}</td>
                    <td className="text-espresso px-4 py-3 text-xs font-medium">{faq.question}</td>
                    <td className="text-walnut px-4 py-3 text-xs">{faq.answer}</td>
                    <td className="px-4 py-3 text-right">
                      {!isReadOnly ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Edit FAQ ${idx + 1}`}
                            onClick={() => handleEdit(faq.localId)}
                            className="border-ledger bg-paper text-walnut hover:text-espresso inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete FAQ ${idx + 1}`}
                            onClick={() => handleDelete(faq.localId)}
                            className="border-ledger bg-paper text-walnut hover:text-btn-red inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Inline Add FAQ Inputs matching screen-5.jpg */}
        {!isReadOnly ? (
          <div className="space-y-4">
            {faqError ? (
              <p className="text-status-danger-ink text-xs font-medium">{faqError}</p>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="faq-question">Question</Label>
              <Input
                id="faq-question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Question"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="faq-answer">Answer</Label>
              <Input
                id="faq-answer"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Answer"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleAddOrUpdateFaq}
                className="text-btn-blue inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium hover:underline"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{editingLocalId ? 'Update This FAQ' : 'Add This FAQ'}</span>
              </button>
              {editingLocalId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingLocalId(null);
                    setQuestion('');
                    setAnswer('');
                  }}
                  className="text-walnut cursor-pointer text-xs hover:underline"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* Bottom Right Save (Purple) & Next (Blue) */}
      <div className="flex items-center justify-end gap-3">
        {!isReadOnly ? (
          <Button
            type="button"
            variant="save"
            size="lg"
            disabled={isSaving}
            onClick={() => void saveDraft()}
          >
            {savingIntent === 'draft' ? 'Saving...' : 'Save'}
          </Button>
        ) : null}
        <Button type="button" variant="primary" size="lg" onClick={() => goToTab('related')}>
          Next
        </Button>
      </div>
    </div>
  );
}
