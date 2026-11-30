"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown, X } from "lucide-react";

export type ComboboxOption = {
  value: string;
  label: string;
};

type ComboboxProps = {
  options: Array<string | ComboboxOption>;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyOptionLabel?: string;
  label?: string;
  name?: string;
  required?: boolean;
  className?: string;
};

export default function Combobox({
  options,
  value,
  onChange,
  placeholder = "Search or select...",
  emptyOptionLabel,
  label,
  name,
  required,
  className = "",
}: ComboboxProps) {
  const reduced = useReducedMotion();
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const inputId = `${baseId}-input`;
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const normalizedOptions = useMemo<ComboboxOption[]>(() => {
    const mapped = options.map((opt) =>
      typeof opt === "string" ? { value: opt, label: opt } : opt,
    );
    if (emptyOptionLabel !== undefined) {
      return [{ value: "", label: emptyOptionLabel }, ...mapped];
    }
    return mapped;
  }, [options, emptyOptionLabel]);

  const selectedLabel =
    normalizedOptions.find((opt) => opt.value === value)?.label ?? value ?? "";

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [openUpwards, setOpenUpwards] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q),
    );
  }, [normalizedOptions, query]);

  useEffect(() => {
    if (!open) return;

    // Flip menu upward when near bottom viewport edge
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpwards(spaceBelow < 240 && rect.top > spaceBelow);
    }

    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  const selectOption = (opt: ComboboxOption) => {
    onChange(opt.value);
    setQuery("");
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      setOpen(true);
      return;
    }

    if (!open) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length === 0 ? 0 : (prev + 1) % filtered.length,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length === 0
          ? 0
          : (prev - 1 + filtered.length) % filtered.length,
      );
    } else if (e.key === "Enter") {
      if (filtered[activeIndex]) {
        e.preventDefault();
        selectOption(filtered[activeIndex]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setQuery("");
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {name ? (
        <input type="hidden" name={name} value={value} required={required} />
      ) : null}
      <div className="relative flex items-center rounded-xl border border-slate-300 bg-white ring-1 ring-transparent focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/25 transition-all">
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-label={label || placeholder}
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && filtered[activeIndex]
              ? `${listboxId}-opt-${activeIndex}`
              : undefined
          }
          value={open ? query : selectedLabel}
          placeholder={selectedLabel || placeholder}
          onClick={() => {
            if (!open) {
              setQuery("");
              setOpen(true);
            }
          }}
          onFocus={() => {
            setQuery("");
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="w-full min-w-0 bg-transparent py-2.5 pl-3.5 pr-16 text-sm text-slate-900 placeholder:text-slate-500 outline-none truncate"
        />

        <div className="absolute right-1.5 flex items-center gap-0.5">
          {value ? (
            <button
              type="button"
              data-compact
              aria-label="Clear selection"
              onClick={() => {
                onChange("");
                setQuery("");
                inputRef.current?.focus();
              }}
              className="icon-hit-target inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            data-compact
            tabIndex={-1}
            aria-label={open ? "Close options" : "Show options"}
            onClick={() => {
              if (open) {
                setOpen(false);
                setQuery("");
              } else {
                setQuery("");
                setOpen(true);
                inputRef.current?.focus();
              }
            }}
            className="icon-hit-target inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.ul
            id={listboxId}
            role="listbox"
            initial={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: openUpwards ? 6 : -6 }
            }
            animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: openUpwards ? 6 : -6 }
            }
            transition={{ type: "spring", stiffness: 450, damping: 32 }}
            style={{ transformOrigin: openUpwards ? "bottom center" : "top center" }}
            className={`absolute left-0 right-0 z-50 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl ${
              openUpwards ? "bottom-full mb-1.5" : "top-full mt-1.5"
            }`}
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-2.5 text-sm text-slate-500">No matches found</li>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === activeIndex;
                return (
                  <li
                    key={`${opt.value}-${idx}`}
                    id={`${listboxId}-opt-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectOption(opt);
                    }}
                    className={`flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                      isHighlighted
                        ? "bg-blue-50 text-blue-900"
                        : "text-slate-700 hover:bg-slate-50"
                    } ${isSelected ? "font-semibold" : ""}`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected ? (
                      <Check className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                    ) : null}
                  </li>
                );
              })
            )}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
