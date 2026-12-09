'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Search, Star } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import { adminCustomerKeys, listAdminCustomers } from '@/lib/admin-customers-client';
import { listAdminProducts } from '@/lib/admin-products-client';
import {
  adminReviewKeys,
  createAdminReview,
  reviewFormToInput,
  type ReviewFormField,
} from '@/lib/admin-reviews-client';
import { cn } from '@/lib/utils';

interface PickOption {
  id: string;
  title: string;
  detail?: string;
}

function useDebounced(value: string, ms = 250): string {
  const [debounced, setDebounced] = React.useState(value);
  React.useEffect(() => {
    const timer = setTimeout(() => setDebounced(value.trim()), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/** Search box with a short list of radio results; the picked option replaces the list. */
function SearchPick({
  id,
  label,
  placeholder,
  search,
  onSearch,
  options,
  loading,
  picked,
  onPick,
  error,
}: {
  id: string;
  label: string;
  placeholder: string;
  search: string;
  onSearch: (value: string) => void;
  options: PickOption[] | undefined;
  loading: boolean;
  picked: PickOption | null;
  onPick: (option: PickOption | null) => void;
  error: string | undefined;
}): React.JSX.Element {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {picked ? (
        <div className="border-btn-purple bg-linen flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm">
          <span className="min-w-0">
            <span className="text-espresso block truncate font-medium">{picked.title}</span>
            {picked.detail ? (
              <span className="text-walnut block text-xs tabular-nums">{picked.detail}</span>
            ) : null}
          </span>
          <Button variant="outline" size="sm" onClick={() => onPick(null)}>
            Change
          </Button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search
              className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              id={id}
              type="search"
              autoComplete="off"
              placeholder={placeholder}
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              className="pl-9"
            />
          </div>
          {options !== undefined || loading ? (
            <div
              role="radiogroup"
              aria-label={`Matching ${label.toLowerCase()}s`}
              className="space-y-1.5"
            >
              {loading && !options ? (
                <p className="text-walnut text-sm">Searching…</p>
              ) : options?.length === 0 ? (
                <p className="text-walnut text-sm">Nothing matches.</p>
              ) : (
                options?.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={false}
                    onClick={() => onPick(o)}
                    className="border-strong bg-paper hover:bg-linen/60 focus-visible:ring-focus-ring flex w-full cursor-pointer flex-col rounded-md border px-3 py-2 text-left text-sm focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <span className="text-espresso truncate font-medium">{o.title}</span>
                    {o.detail ? (
                      <span className="text-walnut text-xs tabular-nums">{o.detail}</span>
                    ) : null}
                  </button>
                ))
              )}
            </div>
          ) : null}
          {error ? (
            <p id={`${id}-error`} className="text-status-danger-ink text-xs">
              {error}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

/** Manual entry of feedback a real customer gave offline; saved as approved. */
export function AddReviewDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const id = React.useId();
  const queryClient = useQueryClient();
  const [customerSearch, setCustomerSearch] = React.useState('');
  const [productSearch, setProductSearch] = React.useState('');
  const [customer, setCustomer] = React.useState<PickOption | null>(null);
  const [product, setProduct] = React.useState<PickOption | null>(null);
  const [city, setCity] = React.useState('');
  const [rating, setRating] = React.useState(5);
  const [comment, setComment] = React.useState('');
  const [errors, setErrors] = React.useState<Partial<Record<ReviewFormField, string>>>({});

  const customerQ = useDebounced(customerSearch);
  const productQ = useDebounced(productSearch);

  const customers = useQuery({
    queryKey: adminCustomerKeys.list({ q: customerQ, limit: 6 }),
    queryFn: () => listAdminCustomers({ q: customerQ, limit: 6 }),
    enabled: customerQ.length >= 2,
  });
  const products = useQuery({
    queryKey: ['admin', 'products', { search: productQ, limit: 6 }],
    queryFn: () => listAdminProducts({ search: productQ, limit: 6 }),
    enabled: productQ.length >= 2,
  });

  const clearError = (field: ReviewFormField) =>
    setErrors((prev) => ({ ...prev, [field]: undefined }));

  const mutation = useMutation({
    mutationFn: createAdminReview,
    onSuccess: async () => {
      toast.success('Review added and approved.');
      await queryClient.invalidateQueries({ queryKey: adminReviewKeys.all });
      onClose();
    },
    onError: (e) =>
      toast.error(e instanceof Error && e.message ? e.message : 'Couldn’t add the review.'),
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = reviewFormToInput({
      productId: product?.id ?? '',
      customerId: customer?.id ?? '',
      city,
      rating,
      comment,
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    mutation.mutate(result.input);
  };

  const formId = `${id}-form`;

  return (
    <Modal
      title="Add review"
      description="Only for feedback a real customer gave you."
      onClose={onClose}
      locked={mutation.isPending}
      className="sm:max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="save" type="submit" form={formId} disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            Add review
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="space-y-4">
        <SearchPick
          id={`${id}-customer`}
          label="Customer"
          placeholder="Phone digits or name"
          search={customerSearch}
          onSearch={setCustomerSearch}
          options={
            customerQ.length >= 2
              ? customers.data?.items.map((c) => ({
                  id: c.id,
                  title: c.name,
                  detail: [c.phone, c.district].filter(Boolean).join(' · '),
                }))
              : undefined
          }
          loading={customers.isFetching}
          picked={customer}
          onPick={(option) => {
            setCustomer(option);
            clearError('customerId');
            // City is prefilled from the customer's latest order district.
            const district = customers.data?.items.find((c) => c.id === option?.id)?.district;
            if (option && district && !city.trim()) setCity(district);
          }}
          error={errors.customerId}
        />
        <SearchPick
          id={`${id}-product`}
          label="Product"
          placeholder="Product name or SKU"
          search={productSearch}
          onSearch={setProductSearch}
          options={
            productQ.length >= 2
              ? products.data?.data.map((p) => ({ id: p.id, title: p.name }))
              : undefined
          }
          loading={products.isFetching}
          picked={product}
          onPick={(option) => {
            setProduct(option);
            clearError('productId');
          }}
          error={errors.productId}
        />

        <fieldset className="space-y-1.5">
          <legend className="text-espresso text-sm font-medium">Rating</legend>
          <div role="radiogroup" aria-label="Rating" className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} star${n === 1 ? '' : 's'}`}
                onClick={() => setRating(n)}
                className="focus-visible:ring-focus-ring cursor-pointer rounded-sm p-0.5 focus-visible:ring-2 focus-visible:outline-none"
              >
                <Star
                  className={cn(
                    'h-6 w-6',
                    n <= rating ? 'fill-btn-yellow text-btn-yellow' : 'text-ledger',
                  )}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor={`${id}-city`}>City</Label>
          <Input
            id={`${id}-city`}
            value={city}
            maxLength={40}
            placeholder="e.g. Dhaka"
            aria-invalid={errors.city ? true : undefined}
            aria-describedby={errors.city ? `${id}-city-error` : undefined}
            onChange={(e) => {
              setCity(e.target.value);
              clearError('city');
            }}
          />
          {errors.city ? (
            <p id={`${id}-city-error`} className="text-status-danger-ink text-xs">
              {errors.city}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${id}-comment`}>Comment</Label>
          <Textarea
            id={`${id}-comment`}
            value={comment}
            rows={4}
            maxLength={1000}
            placeholder="What the customer said, in their words"
            aria-invalid={errors.comment ? true : undefined}
            aria-describedby={errors.comment ? `${id}-comment-error` : undefined}
            onChange={(e) => {
              setComment(e.target.value);
              clearError('comment');
            }}
          />
          {errors.comment ? (
            <p id={`${id}-comment-error`} className="text-status-danger-ink text-xs">
              {errors.comment}
            </p>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
