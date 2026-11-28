import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Button from '../Buttons';
import { cx } from '../shared/styleProps';
import { EMOJI_CATEGORIES } from './emojiData';

const POPOVER_WIDTH = 288;
const POPOVER_HEIGHT = 260;
const GAP = 6;

/**
 * A small emoji picker: a button that opens a popover of emojis grouped in
 * tabs. Doesn't edit any field itself - `onSelect(emoji)` hands the emoji to
 * the caller (see insertAtCursor in ./cursor.js). No library: the emoji list is fixed
 * (emojiData.js) or passed in `categories`.
 *
 * The popover is portaled to document.body with fixed positioning, so it isn't
 * clipped inside a Modal or a scrolling container (same approach as DatePicker).
 *
 * @param {Object} props - Component properties
 * @param {Function} props.onSelect - (emoji: string) => void
 * @param {boolean} props.disabled - Disable the trigger button
 * @param {boolean} props.closeOnSelect - Close the popover after a pick (default false: pick several)
 * @param {Array} props.categories - [{ key, label, icon, emojis: string[] }] (default EMOJI_CATEGORIES)
 * @param {React.ReactNode} props.buttonContent - Content of the trigger button (default 😀)
 * @param {string} props.buttonLabel - Accessible label / tooltip of the trigger
 * @param {Object} props.buttonProps - Extra props for the trigger Button (variant, size, ...)
 * @param {string} props.className - Additional CSS classes for the wrapper
 * @param {string} props.popoverClassName - Additional CSS classes for the popover
 */
const EmojiPicker = ({
  onSelect,
  disabled = false,
  closeOnSelect = false,
  categories = EMOJI_CATEGORIES,
  buttonContent = '😀',
  buttonLabel = 'Insert emoji',
  buttonProps = {},
  className = '',
  popoverClassName = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeKey, setActiveKey] = useState(categories[0]?.key);
  const [position, setPosition] = useState(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const activeCategory = categories.find((c) => c.key === activeKey) || categories[0];

  // Below the trigger when it fits, otherwise above; always inside the viewport.
  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const fitsBelow = rect.bottom + GAP + POPOVER_HEIGHT <= window.innerHeight;
    const top = fitsBelow ? rect.bottom + GAP : Math.max(GAP, rect.top - GAP - POPOVER_HEIGHT);
    const left = Math.min(Math.max(GAP, rect.left), window.innerWidth - POPOVER_WIDTH - GAP);
    setPosition({ top, left });
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    updatePosition();
    const handlePointerDown = (e) => {
      if (popoverRef.current?.contains(e.target) || triggerRef.current?.contains(e.target)) return;
      setIsOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKey, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  const pick = (emoji) => {
    onSelect?.(emoji);
    if (closeOnSelect) setIsOpen(false);
  };

  return (
    <span ref={triggerRef} className={cx('inline-flex', className)}>
      <Button
        variant="secondary"
        size="xs"
        {...buttonProps}
        disabled={disabled}
        ariaLabel={buttonLabel}
        title={buttonLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        // Keep the focus (and the text selection) in the field being edited.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setIsOpen((open) => !open)}
      >
        {buttonContent}
      </Button>

      {isOpen && position && createPortal(
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Emoji picker"
          className={cx('fixed z-[1000] rounded-lg border border-gray-200 bg-white shadow-lg flex flex-col', popoverClassName)}
          style={{ top: position.top, left: position.left, width: POPOVER_WIDTH, height: POPOVER_HEIGHT }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="flex border-b border-gray-200 px-1" role="tablist">
            {categories.map((category) => (
              <button
                key={category.key}
                type="button"
                role="tab"
                aria-selected={category.key === activeCategory?.key}
                title={category.label}
                aria-label={category.label}
                onClick={() => setActiveKey(category.key)}
                className={cx(
                  'flex-1 py-1.5 text-lg cursor-pointer border-b-2',
                  category.key === activeCategory?.key ? 'border-blue-600' : 'border-transparent opacity-60 hover:opacity-100',
                )}
              >
                {category.icon}
              </button>
            ))}
          </div>
          <p className="px-2 pt-1.5 text-xs font-medium text-gray-500">{activeCategory?.label}</p>
          <div className="grid grid-cols-8 gap-0.5 overflow-y-auto p-1.5">
            {(activeCategory?.emojis || []).map((emoji, index) => (
              <button
                key={`${emoji}-${index}`}
                type="button"
                onClick={() => pick(emoji)}
                className="h-8 w-8 rounded text-xl leading-none hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                aria-label={`Insert ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </span>
  );
};

export default EmojiPicker;
