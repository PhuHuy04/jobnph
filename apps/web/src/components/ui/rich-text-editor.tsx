import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, Heading2, Italic, List, ListOrdered, Redo2, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Props = { id?: string; value: string; onChange: (html: string) => void; label: string; invalid?: boolean; placeholder?: string };

/**
 * Soạn thảo mô tả công việc (TipTap). Kết quả là HTML → backend lọc lại bằng sanitize-html
 * (chống XSS), FE hiển thị lại qua RichText (DOMPurify).
 */
export function RichTextEditor({ id, value, onChange, label, invalid }: Props) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: false, code: false, codeBlock: false })],
    content: value,
    editorProps: {
      attributes: { id: id ?? '', role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, class: 'rich-text min-h-36 px-3 py-2 focus:outline-none' },
    },
    // Chỉ báo thay đổi khi NGƯỜI DÙNG gõ → trường không bị đánh dấu "đã sửa" lúc mới mở form
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
  });
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive('bold') ?? false,
      italic: e?.isActive('italic') ?? false,
      h2: e?.isActive('heading', { level: 2 }) ?? false,
      ul: e?.isActive('bulletList') ?? false,
      ol: e?.isActive('orderedList') ?? false,
    }),
  });

  return (
    <div className={cn('overflow-hidden rounded-lg border bg-white focus-within:ring-2 focus-within:ring-brand-500/20', invalid ? 'border-red-500' : 'border-slate-300 focus-within:border-brand-500')}>
      <div className="flex flex-wrap gap-0.5 border-b border-slate-200 bg-slate-50 p-1" role="toolbar" aria-label={`Định dạng ${label}`}>
        <Tool label="In đậm" active={state?.bold} onClick={() => editor?.chain().focus().toggleBold().run()}><Bold /></Tool>
        <Tool label="In nghiêng" active={state?.italic} onClick={() => editor?.chain().focus().toggleItalic().run()}><Italic /></Tool>
        <Tool label="Tiêu đề" active={state?.h2} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 /></Tool>
        <Tool label="Danh sách" active={state?.ul} onClick={() => editor?.chain().focus().toggleBulletList().run()}><List /></Tool>
        <Tool label="Danh sách số" active={state?.ol} onClick={() => editor?.chain().focus().toggleOrderedList().run()}><ListOrdered /></Tool>
        <Tool label="Hoàn tác" onClick={() => editor?.chain().focus().undo().run()}><Undo2 /></Tool>
        <Tool label="Làm lại" onClick={() => editor?.chain().focus().redo().run()}><Redo2 /></Tool>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}

function Tool({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn('rounded p-1.5 text-slate-600 hover:bg-white [&>svg]:size-4', active && 'bg-white text-brand-700 shadow-sm')}
    >
      {children}
    </button>
  );
}
