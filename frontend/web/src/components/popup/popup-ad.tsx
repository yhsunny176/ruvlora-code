'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as React from 'react';
import { X } from 'lucide-react';
import {
  type Popup,
  type PopupStores,
  markPopupShown,
  pickPopup,
  popupTrigger,
  recordPopupDismissed,
} from '@/lib/popup-eligibility';

function browserStores(): PopupStores | null {
  try {
    return { local: window.localStorage, session: window.sessionStorage };
  } catch {
    return null; // storage blocked (sandboxed frame): never show rather than show every page
  }
}

/** Waits for the popup's trigger, then opens it as a native modal dialog (focus trap, Esc, focus return). */
export default function PopupAd({ popups }: { popups: Popup[] }): React.JSX.Element | null {
  const pathname = usePathname();
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const [popup, setPopup] = React.useState<Popup | null>(null);

  React.useEffect(() => {
    const stores = browserStores();
    const candidate = stores && pickPopup(popups, pathname, new Date(), stores);
    if (!stores || !candidate) return;

    const show = (): void => {
      markPopupShown(stores);
      setPopup(candidate);
    };
    const trigger = popupTrigger(
      candidate,
      window.matchMedia('(hover: hover) and (pointer: fine)').matches,
    );

    if (trigger.type === 'delay') {
      const timer = window.setTimeout(show, trigger.ms);
      return () => window.clearTimeout(timer);
    }
    if (trigger.type === 'scroll') {
      const onScroll = (): void => {
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        if (window.scrollY >= scrollable / 2) show();
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      return () => window.removeEventListener('scroll', onScroll);
    }
    const onLeave = (event: MouseEvent): void => {
      if (!event.relatedTarget && event.clientY <= 0) show();
    };
    document.addEventListener('mouseout', onLeave);
    return () => document.removeEventListener('mouseout', onLeave);
  }, [pathname, popups]);

  React.useEffect(() => {
    if (popup && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [popup]);

  if (!popup) return null;

  const close = (): void => dialogRef.current?.close();
  const headlineId = `popup-${popup.id}-headline`;

  return (
    <dialog
      ref={dialogRef}
      data-lenis-prevent
      aria-labelledby={popup.headline ? headlineId : undefined}
      aria-label={popup.headline ? undefined : popup.name}
      onClose={() => {
        const stores = browserStores();
        if (stores) recordPopupDismissed(popup, stores, new Date());
        setPopup(null);
      }}
      // A click on the dialog box itself (not its content) is a backdrop click.
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="ease-editorial m-0 mt-auto max-h-[40vh] w-full max-w-full overflow-hidden rounded-t-xl border-0 bg-white p-0 opacity-100 shadow-xl transition-[opacity,translate] duration-300 backdrop:bg-black/45 motion-reduce:transition-none sm:m-auto sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-[560px] sm:rounded-lg starting:translate-y-4 starting:opacity-0"
    >
      <div className="relative flex h-full max-h-[40vh] flex-row sm:max-h-none">
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="text-brand ease-editorial hover:bg-surface-subtle focus-visible:outline-focus absolute top-1 right-1 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/90 transition-colors duration-[250ms] focus-visible:outline-2 motion-reduce:transition-none"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <picture className="relative block w-2/5 shrink-0 sm:min-h-[187px] sm:w-1/2">
          {popup.mobileImageUrl ? (
            <source media="(max-width: 639px)" srcSet={popup.mobileImageUrl} />
          ) : null}
          <img
            src={popup.desktopImageUrl}
            alt=""
            width={560}
            height={373}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </picture>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 overflow-y-auto p-4 pr-12 sm:gap-3 sm:p-6 sm:pr-12">
          {popup.headline ? (
            <h2
              id={headlineId}
              className="text-brand font-serif text-[22px] leading-[1.15] font-normal sm:text-[30px]"
            >
              {popup.headline}
            </h2>
          ) : null}
          {popup.text ? (
            <p className="text-secondary line-clamp-3 text-[13px] leading-snug sm:text-sm">
              {popup.text}
            </p>
          ) : null}
          {popup.couponCode ? (
            <p className="border-accent-gold text-brand self-start rounded-sm border border-dashed px-2 py-1 font-mono text-[13px] font-semibold">
              {popup.couponCode}
            </p>
          ) : null}
          {popup.ctaLabel && popup.ctaLink ? (
            <Link
              href={popup.ctaLink}
              onClick={close}
              className="bg-accent-gold hover:bg-brand ease-editorial focus-visible:outline-focus mt-1 inline-flex h-11 items-center justify-center self-start rounded-[4px] px-5 text-[13px] font-semibold tracking-[0.04em] text-white uppercase transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
              {popup.ctaLabel}
            </Link>
          ) : null}
        </div>
      </div>
    </dialog>
  );
}
