import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ListPlus, MoreVertical } from 'lucide-react';
import { useAddToList, type AddToListTarget } from '../../context/AddToListContext';

interface ItemOptionsMenuProps {
  target: AddToListTarget;
  className?: string;
}

export function ItemOptionsMenu({ target, className = '' }: ItemOptionsMenuProps) {
  const { openAddToList } = useAddToList();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const toggleMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 160;
      const estimatedHeight = 46;
      const openUpward = rect.bottom + estimatedHeight + 12 > window.innerHeight;
      const left = Math.max(
        8,
        Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)
      );
      const top = openUpward ? rect.top - estimatedHeight - 6 : rect.bottom + 6;
      setPos({ top, left });
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;

    const handleClose = (e: MouseEvent) => {
      if (
        menuRef.current?.contains(e.target as Node) ||
        btnRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    const handleScroll = () => setOpen(false);

    document.addEventListener('mousedown', handleClose);
    window.addEventListener('keydown', handleEsc);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleClose);
      window.removeEventListener('keydown', handleEsc);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label="More options"
        title="More options"
        onClick={toggleMenu}
        className={`inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#A9A6B3] transition hover:bg-[#1C1C28] hover:text-[#F5F3EE] ${className}`}
      >
        <MoreVertical size={15} />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: pos.top, left: pos.left }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className="fixed z-50 w-40 rounded-xl border border-[#2F2F42] bg-[#14141C] p-1 shadow-2xl"
          >
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setOpen(false);
                openAddToList(target);
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#F5F3EE] transition hover:bg-[#1C1C28] hover:text-[#38E08D]"
            >
              <ListPlus size={14} className="text-[#38E08D]" />
              Add to list
            </button>
          </div>,
          document.body
        )}
    </>
  );
}
