import type * as React from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight, MessageCircle, Phone } from 'lucide-react';
import type { TiptapBlock } from '@ruvlora/shared';
import { PolicyReveal } from '@/components/content/policy-reveal';
import { RichTextBlocks } from '@/components/content/rich-text';
import type { PolicyContact, PolicySection } from '@/lib/cms-pages';

export interface PolicyLayoutProps {
  title: string;
  updatedAt: string;
  summary: readonly TiptapBlock[] | null;
  sections: readonly PolicySection[];
  contact: PolicyContact;
  /** The rendered page body. */
  children: React.ReactNode;
}

const FOCUS = 'focus-visible:outline-focus focus-visible:outline-2 focus-visible:outline-offset-2';

export const formatUpdated = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  });

function Toc({ sections }: { sections: readonly PolicySection[] }) {
  return (
    <ol className="space-y-1">
      {sections.map((s) => (
        <li key={s.id}>
          <a
            href={`#${s.id}`}
            className={`text-secondary hover:text-brand flex gap-3 py-1.5 text-[14px] leading-snug transition-colors ${FOCUS}`}
          >
            <span className="text-accent-gold tabular-nums">
              {String(s.number).padStart(2, '0')}
            </span>
            <span>{s.title}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

/** Reading-first policy page: title, "At a glance", TOC (sticky on desktop), body, help card. */
export function PolicyLayout({
  title,
  updatedAt,
  summary,
  sections,
  contact,
  children,
}: PolicyLayoutProps): React.JSX.Element {
  const hasToc = sections.length > 1;

  return (
    <PolicyReveal>
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 pb-20 sm:px-6 md:px-8 lg:px-12 lg:pt-10 lg:pb-28 xl:px-20 print:p-0">
        <nav
          aria-label="Breadcrumb"
          className="text-secondary flex items-center gap-1.5 text-[13px] print:hidden"
        >
          <Link href="/" className={`hover:text-brand transition-colors ${FOCUS}`}>
            Home
          </Link>
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-70" />
          <span aria-current="page" className="text-brand truncate font-medium">
            {title}
          </span>
        </nav>

        <div
          className={
            hasToc
              ? 'mt-8 lg:mt-12 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16 xl:gap-24'
              : 'mt-8 lg:mt-12'
          }
        >
          {hasToc ? (
            <aside className="hidden lg:block print:hidden">
              <nav aria-label="On this page" className="sticky top-8">
                <p className="text-brand mb-3 text-[12px] font-semibold tracking-[0.16em] uppercase">
                  On this page
                </p>
                <Toc sections={sections} />
              </nav>
            </aside>
          ) : null}

          <article className="text-primary mx-auto w-full max-w-[700px] text-[17px] leading-[1.7] lg:mx-0 lg:text-[18px] print:max-w-none print:text-[12pt] print:text-black">
            <header className="border-hairline border-b pb-8">
              <h1 className="text-brand font-serif text-[40px] leading-[1.1] font-normal tracking-tight sm:text-[52px]">
                {title}
              </h1>
              <p className="text-secondary mt-4 text-[14px]">
                Last updated <time dateTime={updatedAt}>{formatUpdated(updatedAt)}</time>
              </p>
            </header>

            {summary ? (
              <aside
                data-policy-reveal
                aria-labelledby="at-a-glance"
                className="bg-surface-warm border-accent-gold/40 mt-8 border px-5 py-5 sm:px-7 sm:py-6 print:border-black"
              >
                <h2
                  id="at-a-glance"
                  className="text-brand text-[12px] font-semibold tracking-[0.16em] uppercase"
                >
                  At a glance
                </h2>
                <div className="text-[16px] leading-[1.65] [&_li>p]:my-0 [&>*:first-child]:mt-3 [&>*:last-child]:mb-0 [&>p]:my-3">
                  <RichTextBlocks blocks={summary} />
                </div>
              </aside>
            ) : null}

            {hasToc ? (
              <details className="group border-hairline mt-8 border lg:hidden print:hidden">
                <summary
                  className={`text-brand flex min-h-12 cursor-pointer list-none items-center justify-between px-5 text-[14px] font-semibold [&::-webkit-details-marker]:hidden ${FOCUS}`}
                >
                  On this page
                  <ChevronDown
                    aria-hidden="true"
                    className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  />
                </summary>
                <nav aria-label="On this page" className="border-hairline border-t px-5 py-3">
                  <Toc sections={sections} />
                </nav>
              </details>
            ) : null}

            <div className="mt-6">{children}</div>

            <section
              data-policy-reveal
              aria-labelledby="still-questions"
              className="bg-surface-subtle mt-16 px-6 py-8 sm:px-8 print:hidden"
            >
              <h2
                id="still-questions"
                className="text-brand font-serif text-[28px] leading-tight font-normal"
              >
                Still have questions?
              </h2>
              <p className="text-secondary mt-2 text-[16px]">
                Our team is happy to help with orders, delivery and returns.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <a
                  href={contact.phoneHref}
                  className={`bg-brand hover:bg-primary inline-flex min-h-11 items-center justify-center gap-2 px-6 text-[14px] font-medium text-white transition-colors motion-reduce:transition-none ${FOCUS}`}
                >
                  <Phone aria-hidden="true" className="h-4 w-4" />
                  Call {contact.phoneDisplay}
                </a>
                {contact.whatsappHref ? (
                  <a
                    href={contact.whatsappHref}
                    rel="noopener noreferrer"
                    className={`border-brand text-brand hover:bg-brand inline-flex min-h-11 items-center justify-center gap-2 border px-6 text-[14px] font-medium transition-colors hover:text-white motion-reduce:transition-none ${FOCUS}`}
                  >
                    <MessageCircle aria-hidden="true" className="h-4 w-4" />
                    WhatsApp us
                  </a>
                ) : null}
              </div>
            </section>
          </article>
        </div>
      </div>
    </PolicyReveal>
  );
}
