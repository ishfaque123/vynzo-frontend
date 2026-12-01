'use client';

import { useEffect, useRef, useState } from 'react';
import { COUNTRIES, type Country } from '@/lib/countries';

interface CountryPickerProps {
  value: string;
  onChange: (code: string) => void;
  error?: boolean;
}

function ChevronDown() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

// Searchable country picker (2026-12-01, profile setup). The full country
// list is shown in PURE alphabetical order by name (owner order: A first,
// then B, then C, and so on to Z — no popular-first grouping, no divider).
// Typing in the search box filters the same alphabetical list by name.
// The selected value is the 2-letter ISO code, the canonical format the
// backend stores (see backend/src/utils/country.ts normalizeCountry).
export default function CountryPicker({ value, onChange, error }: CountryPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected: Country | undefined = COUNTRIES.find((c) => c.code === value);

  const filtered = query.trim()
    ? COUNTRIES.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()))
    : COUNTRIES;

  function openPanel() {
    setQuery('');
    setOpen(true);
  }

  function select(code: string) {
    onChange(code);
    setOpen(false);
    setQuery('');
  }

  // Close on outside click and on Escape.
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open ]);

  // Focus the search box when the panel opens.
  useEffect(() => {
    if (open) searchRef.current?.focus();
  }, [open ]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openPanel())}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex h-12 w-full items-center justify-between rounded-lg border bg-white px-4 py-3 text-left ${
          error ? 'border-red-400' : 'border-slate-300'
        } ${selected ? 'text-slate-900' : 'text-slate-400'}`}
      >
        <span className="truncate">
          {selected ? (
            <>
              <span className="mr-2">{selected.flag}</span>
              {selected.name}
            </>
          ) : (
            'Search or select your country'
          )}
        </span>
        <span className="ml-2 shrink-0 text-slate-400">
          <ChevronDown />
        </span>
      </button>

      {open && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 p-2">
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search countries"
              aria-label="Search countries"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>
          <ul role="listbox" aria-label="Countries" className="max-h-64 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <li className="px-4 py-3 text-sm text-slate-400">No country found</li>
            )}
            {filtered.map((c) => (
              <li key={c.code} role="option" aria-selected={c.code === value}>
                <button
                  type="button"
                  onClick={() => select(c.code)}
                  className={`flex w-full items-center px-4 py-2 text-left text-sm hover:bg-slate-50 ${
                    c.code === value ? 'font-semibold text-slate-900' : 'text-slate-700'
                  }`}
                >
                  <span className="mr-2">{c.flag}</span>
                  {c.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
