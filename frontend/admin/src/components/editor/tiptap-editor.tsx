'use client';

import * as React from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Undo2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const EMPTY_PROSEMIRROR_DOC: Record<string, unknown> = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

export interface TiptapEditorProps {
  id?: string | undefined;
  value: Record<string, unknown>;
  onChange: (nextJson: Record<string, unknown>) => void;
  disabled?: boolean | undefined;
  placeholder?: string | undefined;
  ariaLabel?: string | undefined;
  hasError?: boolean | undefined;
}

export function extractPlainTextFromDoc(doc: Record<string, unknown> | undefined): string {
  if (!doc) return '';
  const walk = (node: unknown): string => {
    if (!node || typeof node !== 'object') return '';
    const obj = node as Record<string, unknown>;
    if (typeof obj['text'] === 'string') return obj['text'];
    if (Array.isArray(obj['content'])) {
      return obj['content'].map(walk).join(' ');
    }
    return '';
  };
  return walk(doc).replace(/\s+/g, ' ').trim();
}

export function TiptapEditor({
  id,
  value,
  onChange,
  disabled = false,
  placeholder = 'Write the full fragrance description...',
  ariaLabel = 'Long description',
  hasError = false,
}: TiptapEditorProps): React.JSX.Element {
  const isUpdatingFromPropRef = React.useRef(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        codeBlock: false,
        code: false,
        horizontalRule: false,
      }),
    ],
    content: value ?? EMPTY_PROSEMIRROR_DOC,
    editable: !disabled,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': ariaLabel,
        class:
          'min-h-[128px] max-h-[280px] overflow-y-auto px-3 py-2.5 text-sm text-espresso focus:outline-none [&_h2]:mt-2.5 [&_h2]:mb-1 [&_h2]:text-base [&_h2]:font-semibold [&_h3]:mt-2 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_p]:mb-1.5 [&_ul]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-strong [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-walnut',
      },
    },
    onUpdate: ({ editor: current }) => {
      if (isUpdatingFromPropRef.current) return;
      // Programmatic updates (schema normalization, content sync) happen while the editor is
      // unfocused; only report real user edits so the form is not marked dirty spuriously.
      if (!current.isFocused) return;
      onChange(current.getJSON() as Record<string, unknown>);
    },
  });

  React.useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  React.useEffect(() => {
    if (!editor) return;
    const currentJson = JSON.stringify(editor.getJSON());
    const incomingJson = JSON.stringify(value ?? EMPTY_PROSEMIRROR_DOC);
    if (currentJson !== incomingJson) {
      isUpdatingFromPropRef.current = true;
      editor.commands.setContent(value ?? EMPTY_PROSEMIRROR_DOC, { emitUpdate: false });
      isUpdatingFromPropRef.current = false;
    }
  }, [editor, value]);

  const plainText = extractPlainTextFromDoc(value);

  const toolbarItems = editor
    ? [
        {
          label: 'Heading 2',
          icon: Heading2,
          active: editor.isActive('heading', { level: 2 }),
          action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
        },
        {
          label: 'Heading 3',
          icon: Heading3,
          active: editor.isActive('heading', { level: 3 }),
          action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
        },
        {
          label: 'Bold',
          icon: Bold,
          active: editor.isActive('bold'),
          action: () => editor.chain().focus().toggleBold().run(),
        },
        {
          label: 'Italic',
          icon: Italic,
          active: editor.isActive('italic'),
          action: () => editor.chain().focus().toggleItalic().run(),
        },
        {
          label: 'Bullet List',
          icon: List,
          active: editor.isActive('bulletList'),
          action: () => editor.chain().focus().toggleBulletList().run(),
        },
        {
          label: 'Ordered List',
          icon: ListOrdered,
          active: editor.isActive('orderedList'),
          action: () => editor.chain().focus().toggleOrderedList().run(),
        },
        {
          label: 'Blockquote',
          icon: Quote,
          active: editor.isActive('blockquote'),
          action: () => editor.chain().focus().toggleBlockquote().run(),
        },
      ]
    : [];

  return (
    <div
      className={cn(
        'bg-paper overflow-hidden rounded-md border transition-colors duration-150',
        hasError ? 'border-btn-red' : 'border-strong focus-within:border-btn-blue',
        disabled ? 'bg-linen opacity-75' : '',
      )}
    >
      <div
        role="toolbar"
        aria-label="Rich text formatting"
        className="border-ledger bg-linen flex flex-wrap items-center justify-between gap-1 border-b px-2 py-1"
      >
        <div className="flex flex-wrap items-center gap-0.5">
          {toolbarItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                aria-label={item.label}
                aria-pressed={item.active}
                disabled={disabled || !editor}
                onClick={item.action}
                className={cn(
                  'focus-visible:ring-focus-ring inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm transition-colors duration-150 focus-visible:ring-1 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45',
                  item.active
                    ? 'bg-sidebar text-white'
                    : 'text-walnut hover:bg-paper hover:text-espresso',
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="Undo"
            disabled={disabled || !editor?.can().undo()}
            onClick={() => editor?.chain().focus().undo().run()}
            className="text-walnut hover:bg-paper hover:text-espresso inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Redo"
            disabled={disabled || !editor?.can().redo()}
            onClick={() => editor?.chain().focus().redo().run()}
            className="text-walnut hover:bg-paper hover:text-espresso inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="relative">
        {!plainText ? (
          <p className="text-muted pointer-events-none absolute top-2.5 left-3 text-sm">
            {placeholder}
          </p>
        ) : null}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
