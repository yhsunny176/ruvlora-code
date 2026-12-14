import * as React from 'react';
import Link from 'next/link';
import type { TiptapBlock, TiptapInline, TiptapMark } from '@ruvlora/shared';
import type { PolicySection } from '@/lib/cms-pages';

/**
 * Whitelist Tiptap JSON -> React renderer for CMS pages. Text always goes through React
 * (escaped); unknown node/mark types render nothing. Input should come from `parsePolicyDoc`.
 */
export interface RichTextProps {
  blocks: readonly TiptapBlock[];
  /** Ids/numbers for the top-level H2s, from `parsePolicyDoc`. */
  sections: readonly PolicySection[];
}

const LINK_CLASS =
  'text-brand decoration-accent-gold/60 hover:decoration-brand underline underline-offset-4 transition-colors focus-visible:outline-focus focus-visible:outline-2 focus-visible:outline-offset-2';

function MarkedLink({ href, children }: { href: string; children: React.ReactNode }) {
  if (/^\/(?!\/)/.test(href)) {
    return (
      <Link href={href} className={LINK_CLASS}>
        {children}
      </Link>
    );
  }
  if (/^https:\/\//.test(href)) {
    return (
      <a href={href} rel="noopener noreferrer" className={LINK_CLASS}>
        {children}
      </a>
    );
  }
  if (/^(mailto|tel):\S+$/.test(href)) {
    return (
      <a href={href} className={LINK_CLASS}>
        {children}
      </a>
    );
  }
  return <>{children}</>;
}

function applyMark(node: React.ReactNode, mark: TiptapMark): React.ReactNode {
  switch (mark.type) {
    case 'bold':
      return <strong>{node}</strong>;
    case 'italic':
      return <em>{node}</em>;
    case 'strike':
      return <s>{node}</s>;
    case 'underline':
      return <u>{node}</u>;
    case 'link':
      return <MarkedLink href={mark.attrs.href}>{node}</MarkedLink>;
    default:
      return node;
  }
}

function Inline({ content = [] }: { content?: readonly TiptapInline[] | undefined }) {
  return content.map((node, i) => {
    if (node.type === 'hardBreak') return <br key={i} />;
    if (node.type !== 'text') return null;
    // Links wrap the other marks so one anchor holds the whole styled run.
    const marks = [...(node.marks ?? [])].sort(
      (a, b) => Number(a.type === 'link') - Number(b.type === 'link'),
    );
    return (
      <React.Fragment key={i}>{marks.reduce<React.ReactNode>(applyMark, node.text)}</React.Fragment>
    );
  });
}

function Block({ block, section }: { block: TiptapBlock; section?: PolicySection | undefined }) {
  switch (block.type) {
    case 'paragraph':
      return (
        <p className="my-5">
          <Inline content={block.content} />
        </p>
      );
    case 'heading':
      if (block.attrs.level === 2 && section) {
        return (
          <h2
            id={section.id}
            className="group text-brand mt-14 mb-4 scroll-mt-8 font-serif text-[28px] leading-tight font-normal sm:text-[32px]"
          >
            <span className="text-accent-gold mr-3 tabular-nums">
              {String(section.number).padStart(2, '0')}
            </span>
            <Inline content={block.content} />
            <a
              href={`#${section.id}`}
              aria-label={`Link to section: ${section.title}`}
              className="text-muted hover:text-brand focus-visible:outline-focus ml-2 font-sans text-lg opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 print:hidden"
            >
              #
            </a>
          </h2>
        );
      }
      return block.attrs.level === 2 ? (
        <h2 className="text-brand mt-10 mb-3 font-serif text-[26px] leading-tight font-normal">
          <Inline content={block.content} />
        </h2>
      ) : (
        <h3 className="text-brand mt-9 mb-2 font-sans text-[19px] leading-snug font-semibold">
          <Inline content={block.content} />
        </h3>
      );
    case 'bulletList':
      return (
        <ul className="marker:text-accent-gold my-5 list-disc space-y-2 pl-6">
          {block.content.map((item, i) => (
            <li key={i} className="pl-1 [&>p]:my-0">
              <Blocks blocks={item.content} />
            </li>
          ))}
        </ul>
      );
    case 'orderedList':
      return (
        <ol
          start={block.attrs?.start}
          className="marker:text-accent-gold my-5 list-decimal space-y-2 pl-6 marker:tabular-nums"
        >
          {block.content.map((item, i) => (
            <li key={i} className="pl-1 [&>p]:my-0">
              <Blocks blocks={item.content} />
            </li>
          ))}
        </ol>
      );
    case 'blockquote':
      return (
        <blockquote className="border-accent-gold text-secondary my-6 border-l-2 pl-5 italic">
          <Blocks blocks={block.content} />
        </blockquote>
      );
    default:
      return null;
  }
}

function Blocks({ blocks }: { blocks: readonly TiptapBlock[] }) {
  return blocks.map((block, i) => <Block key={i} block={block} />);
}

/** Top level: H2s get their section id, number and anchor link. */
export function RichText({ blocks, sections }: RichTextProps): React.JSX.Element {
  let h2 = 0;
  return (
    <>
      {blocks.map((block, i) => {
        const section =
          block.type === 'heading' && block.attrs.level === 2 ? sections[h2++] : undefined;
        return <Block key={i} block={block} section={section} />;
      })}
    </>
  );
}

export { Blocks as RichTextBlocks };
