'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Loader2, Search, Star } from 'lucide-react';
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

/**
 * Dropdown with type-to-filter: opens on focus with the first matches, narrows as you type,
 * arrow keys + Enter to pick. The picked option replaces the box until "Change".
 */
function Combobox({
  id,
  label,
  placeholder,
  search,
  onSearch,
  options,
  loading,
  emptyText,
  picked,
  onPick,
  error,
}: {
  id: string;
  label: string;
  placeholder: string;
  search: string;
  onSearch: (value: string) => void;
  options: PickOption[];
  loading: boolean;
  emptyText: string;
  picked: PickOption | null;
  onPick: (option: PickOption | null) => void;
  error: string | undefined;
}): React.JSX.Element {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const listId = `${id}-list`;
  const hadPick = React.useRef(false);

  // After "Change", put the cursor back in the box with the list open.
  React.useEffect(() => {
    if (hadPick.current && !picked) inputRef.current?.focus();
    hadPick.current = Boolean(picked);
  }, [picked]);

  React.useEffect(() => setActive(0), [search]);

  const pick = (option: PickOption) => {
    setOpen(false);
    onPick(option);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => Math.min(Math.max(i + step, 0), Math.max(options.length - 1, 0)));
    } else if (e.key === 'Enter' && open && options[active]) {
      e.preventDefault();
      pick(options[active]);
    } else if (e.key === 'Escape' && open) {
      // Close only the list, not the whole dialog.
      e.preventDefault();
      e.nativeEvent.stopImmediatePropagation();
      setOpen(false);
    }
  };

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
              ref={inputRef}
              id={id}
              role="combobox"
              autoComplete="off"
              placeholder={placeholder}
              value={search}
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={open && options[active] ? `${listId}-${active}` : undefined}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              onFocus={() => setOpen(true)}
              onClick={() => setOpen(true)}
              onBlur={() => setOpen(false)}
              onKeyDown={onKeyDown}
              onChange={(e) => {
                onSearch(e.target.value);
                setOpen(true);
              }}
              className="pr-9 pl-9"
            />
            <ChevronDown
              className="text-muted pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>
          {open ? (
            <ul
              id={listId}
              role="listbox"
              aria-label={label}
              className="border-strong bg-paper max-h-60 overflow-y-auto rounded-md border p-1 shadow-sm"
            >
              {loading && options.length === 0 ? (
                <li className="text-walnut px-3 py-2 text-sm">Loading…</li>
              ) : options.length === 0 ? (
                <li className="text-walnut px-3 py-2 text-sm">{emptyText}</li>
              ) : (
                options.map((o, i) => (
                  <li
                    key={o.id}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    // Keep focus in the input so blur doesn't close the list before the click.
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(o)}
                    className={cn(
                      'flex cursor-pointer flex-col rounded-sm px-3 py-2 text-sm',
                      i === active ? 'bg-linen' : '',
                    )}
                  >
                    <span className="text-espresso truncate font-medium">{o.title}</span>
                    {o.detail ? (
                      <span className="text-walnut text-xs tabular-nums">{o.detail}</span>
                    ) : null}
                  </li>
                ))
              )}
            </ul>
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

  // Shortcut: first 50 matches only; typing narrows the list on the server.
  const customerParams = {
    q: customerQ.length >= 2 ? customerQ : undefined,
    sort: 'orders' as const,
    limit: 50,
  };
  const customers = useQuery({
    queryKey: adminCustomerKeys.list(customerParams),
    queryFn: () => listAdminCustomers(customerParams),
  });
  // Only people who ordered can have given feedback (the API checks this too).
  const customersWhoOrdered = (customers.data?.items ?? []).filter((c) => c.orders.total > 0);

  const productParams = {
    search: productQ.length >= 2 ? productQ : undefined,
    status: 'active' as const,
    limit: 50,
  };
  const products = useQuery({
    queryKey: ['admin', 'products', productParams],
    queryFn: () => listAdminProducts(productParams),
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
        <Combobox
          id={`${id}-customer`}
          label="Customer"
          placeholder="Pick a customer, or type phone digits or name"
          search={customerSearch}
          onSearch={setCustomerSearch}
          options={customersWhoOrdered.map((c) => ({
            id: c.id,
            title: c.name,
            detail: [
              c.phone,
              c.district,
              `${c.orders.total} order${c.orders.total === 1 ? '' : 's'}`,
            ]
              .filter(Boolean)
              .join(' · '),
          }))}
          loading={customers.isFetching}
          emptyText={
            customers.isError ? 'Couldn’t load customers.' : 'No customer with orders matches.'
          }
          picked={customer}
          onPick={(option) => {
            setCustomer(option);
            clearError('customerId');
            // City is prefilled from the customer's latest order district.
            const district = customersWhoOrdered.find((c) => c.id === option?.id)?.district;
            if (option && district && !city.trim()) setCity(district);
          }}
          error={errors.customerId}
        />
        <Combobox
          id={`${id}-product`}
          label="Product"
          placeholder="Pick a product, or type its name"
          search={productSearch}
          onSearch={setProductSearch}
          options={(products.data?.data ?? []).map((p) => ({ id: p.id, title: p.name }))}
          loading={products.isFetching}
          emptyText={products.isError ? 'Couldn’t load products.' : 'No published product matches.'}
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
