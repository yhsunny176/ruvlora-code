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

    // Fetch the artwork now so it is there the moment the trigger fires.
    new Image().src = candidate.imageUrl;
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
  return (
    <dialog
      ref={dialogRef}
      data-lenis-prevent
      aria-label={popup.name}
      onClose={() => {
        const stores = browserStores();
        if (stores) recordPopupDismissed(popup, stores, new Date());
        setPopup(null);
      }}
      // A click on the dialog box itself (not its content) is a backdrop click.
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="ease-editorial m-auto max-h-none max-w-none overflow-visible border-0 bg-transparent p-0 opacity-100 transition-[opacity,translate] duration-300 backdrop:bg-black/60 motion-reduce:transition-none starting:translate-y-4 starting:opacity-0"
    >
      {/* Square side: fits 480px, the screen width, and the screen height minus the button. */}
      <div className="flex w-[min(480px,calc(100vw-2rem),calc(100dvh-7rem))] flex-col items-center gap-3">
        <div className="relative w-full">
          <img
            src={popup.imageUrl}
            alt={popup.name}
            width={1080}
            height={1080}
            decoding="async"
            className="aspect-square w-full rounded-lg bg-white object-cover shadow-xl"
          />
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="text-brand ease-editorial hover:bg-surface-subtle focus-visible:outline-focus absolute top-2 right-2 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/90 shadow-md transition-colors duration-[250ms] focus-visible:outline-2 motion-reduce:transition-none"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {popup.ctaLink ? (
          <Link
            href={popup.ctaLink}
            onClick={close}
            className="bg-accent-gold hover:bg-brand ease-editorial inline-flex h-11 items-center justify-center rounded-[4px] px-8 text-[13px] font-semibold tracking-[0.04em] text-white uppercase shadow-md transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
          >
            {popup.ctaLabel ?? 'Shop Now'}
          </Link>
        ) : null}
      </div>
    </dialog>
  );
}
