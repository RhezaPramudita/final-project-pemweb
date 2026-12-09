import { useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

export default function PoolSelect({
  id,
  ariaLabel,
  value,
  onChange,
  options = [],
  placeholder = 'Pilih...',
  className = '',
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listId = useId();
  const prefersReduced = useReducedMotion();

  const stringValue = String(value ?? '');
  const selectedIndex = options.findIndex((opt) => String(opt.value) === stringValue);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  useEffect(() => {
    if (!open) return undefined;

    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey, true);
    };
  }, [open]);

  const handleToggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
      }
      return next;
    });
  };

  const selectOption = (opt) => {
    onChange?.(String(opt.value));
    setOpen(false);
    buttonRef.current?.focus();
  };

  const handleButtonKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
      } else {
        setActiveIndex((idx) => (idx + 1) % Math.max(options.length, 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(selectedIndex >= 0 ? selectedIndex : Math.max(options.length - 1, 0));
      } else {
        setActiveIndex((idx) => (idx - 1 + options.length) % Math.max(options.length, 1));
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (open && activeIndex >= 0 && options[activeIndex]) {
        e.preventDefault();
        selectOption(options[activeIndex]);
      }
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={handleToggle}
        onKeyDown={handleButtonKeyDown}
        className="flex h-11 w-full items-center justify-between gap-2 rounded-[4px] border-2 border-[#111111] bg-white px-3 text-left text-xs font-bold text-[#111111] transition-colors hover:bg-[#FAFAFA] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <svg
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
          className={`h-3 w-3 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        >
          <path
            d="M2 4L6 8L10 4"
            stroke="#111111"
            strokeWidth="2.2"
            strokeLinecap="square"
          />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listId}
            role="listbox"
            aria-label={ariaLabel || placeholder}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
            className="absolute left-0 right-0 z-50 mt-1.5 max-h-60 overflow-y-auto rounded-[4px] border-2 border-[#111111] bg-white py-1 shadow-[3px_3px_0_#111111]"
          >
            {options.map((opt, idx) => {
              const isSelected = String(opt.value) === stringValue;
              const isHighlighted = idx === activeIndex;
              return (
                <li
                  key={String(opt.value)}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectOption(opt);
                  }}
                  className={`flex min-h-[38px] cursor-pointer items-center justify-between gap-2 px-3 py-2 text-xs font-bold transition-colors ${
                    isSelected
                      ? 'bg-[#00CCFF] text-[#111111]'
                      : isHighlighted
                        ? 'bg-[#F4F4F5] text-[#111111]'
                        : 'bg-white text-[#111111]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && (
                    <span className="font-mono-tabular shrink-0 text-[10px] font-extrabold uppercase">
                      OK
                    </span>
                  )}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
