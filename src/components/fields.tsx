import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';

interface BaseProps {
  label: string;
  name: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  optional?: boolean;
}

function Label({ htmlFor, label, required, optional }: { htmlFor?: string; label: string; required?: boolean; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[14px] font-medium text-ink">
      {label}
      {required && <span className="sr-only"> (required)</span>}
      {optional && <span className="ml-1.5 font-normal text-sub">Optional</span>}
    </label>
  );
}

function Help({ id, hint, error }: { id: string; hint?: ReactNode; error?: string }) {
  return (
    <>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-sub-strong">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] font-medium text-error">
          {error}
        </p>
      )}
    </>
  );
}

const describedBy = (id: string, hint?: ReactNode, error?: string) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

export function TextField({
  label,
  name,
  hint,
  error,
  required,
  optional,
  value,
  onChange,
  type = 'text',
  placeholder,
  autoComplete,
  inputMode,
}: BaseProps & {
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: 'url' | 'email' | 'text';
}) {
  const id = useId();
  return (
    <div data-field={name}>
      <Label htmlFor={id} label={label} required={required} optional={optional} />
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className="field-input"
      />
      <Help id={id} hint={hint} error={error} />
    </div>
  );
}

export function TextArea({
  label,
  name,
  hint,
  error,
  required,
  optional,
  value,
  onChange,
  rows = 4,
  maxLength,
  placeholder,
}: BaseProps & { value: string; onChange: (v: string) => void; rows?: number; maxLength?: number; placeholder?: string }) {
  const id = useId();
  const over = maxLength !== undefined && value.length > maxLength;
  return (
    <div data-field={name}>
      <div className="flex items-baseline justify-between gap-4">
        <Label htmlFor={id} label={label} required={required} optional={optional} />
        {maxLength && (
          <span className={`font-mono text-[12px] ${over ? 'text-error' : 'text-sub'}`} aria-live="polite">
            {value.length}/{maxLength}
          </span>
        )}
      </div>
      <textarea
        id={id}
        name={name}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        aria-invalid={error || over ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className="field-input resize-y leading-relaxed"
      />
      <Help id={id} hint={hint} error={error} />
    </div>
  );
}

export function SelectField({
  label,
  name,
  hint,
  error,
  required,
  optional,
  value,
  onChange,
  options,
  placeholder = 'Choose…',
}: BaseProps & {
  value: string;
  onChange: (v: string) => void;
  options: readonly (string | { value: string; label: string })[];
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div data-field={name}>
      <Label htmlFor={id} label={label} required={required} optional={optional} />
      <div className="relative">
        <select
          id={id}
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          className="field-input appearance-none pr-9"
        >
          <option value="">{placeholder}</option>
          {options.map((o) => {
            const v = typeof o === 'string' ? o : o.value;
            const l = typeof o === 'string' ? o : o.label;
            return (
              <option key={v} value={v}>
                {l}
              </option>
            );
          })}
        </select>
        <svg className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-sub" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <Help id={id} hint={hint} error={error} />
    </div>
  );
}

export function ChoiceGroup({
  label,
  name,
  hint,
  error,
  required,
  options,
  value,
  onChange,
  columns = 1,
}: BaseProps & {
  options: readonly (string | { value: string; label: string })[];
  columns?: 1 | 2 | 3;
} & ({ value: string; onChange: (v: string) => void } | never)) {
  const id = useId();
  return (
    <fieldset data-field={name} aria-describedby={describedBy(id, hint, error)}>
      <legend className="mb-2 text-[14px] font-medium">
        {label}
        {required && <span className="sr-only"> (required)</span>}
      </legend>
      <div className={`grid gap-2 ${columns === 3 ? 'sm:grid-cols-3' : columns === 2 ? 'sm:grid-cols-2' : ''}`}>
        {options.map((o) => {
          const v = typeof o === 'string' ? o : o.value;
          const l = typeof o === 'string' ? o : o.label;
          const checked = value === v;
          return (
            <label
              key={v}
              className={`flex cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border px-3 py-2.5 text-[14px] transition-colors ${
                checked ? 'border-ink bg-surface' : 'border-line-strong bg-surface hover:border-sub'
              }`}
            >
              <input type="radio" name={name} value={v} checked={checked} onChange={() => onChange(v)} className="size-4 accent-ink" />
              {l}
            </label>
          );
        })}
      </div>
      <Help id={id} hint={hint} error={error} />
    </fieldset>
  );
}

export function MultiChoice({
  label,
  name,
  hint,
  error,
  required,
  options,
  value,
  onChange,
}: BaseProps & { options: readonly string[]; value: string[]; onChange: (v: string[]) => void }) {
  const id = useId();
  const toggle = (o: string) => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  return (
    <fieldset data-field={name} aria-describedby={describedBy(id, hint, error)}>
      <legend className="mb-2 text-[14px] font-medium">
        {label}
        {required && <span className="sr-only"> (required)</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const checked = value.includes(o);
          return (
            <label
              key={o}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[14px] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink ${
                checked ? 'border-ink bg-ink text-contrast' : 'border-line-strong bg-surface hover:border-sub'
              }`}
            >
              <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggle(o)} />
              {checked && (
                <svg viewBox="0 0 16 16" className="size-3.5 text-lime" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              {o}
            </label>
          );
        })}
      </div>
      <Help id={id} hint={hint} error={error} />
    </fieldset>
  );
}

/** Free-form tags with suggestions; Enter or comma adds a tag. */
export function TagInput({
  label,
  name,
  hint,
  error,
  required,
  optional,
  value,
  onChange,
  suggestions = [],
  placeholder,
  max = 20,
}: BaseProps & { value: string[]; onChange: (v: string[]) => void; suggestions?: readonly string[]; placeholder?: string; max?: number }) {
  const id = useId();
  const [draft, setDraft] = useState('');
  const add = (raw: string) => {
    const t = raw.trim().replace(/,$/, '');
    if (!t || value.length >= max || value.some((v) => v.toLowerCase() === t.toLowerCase())) return;
    onChange([...value, t]);
    setDraft('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(draft);
    } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
  };
  const remaining = suggestions.filter((s) => !value.includes(s));
  return (
    <div data-field={name}>
      <Label htmlFor={id} label={label} required={required} optional={optional} />
      <div
        className={`field-input flex flex-wrap items-center gap-1.5 !py-2 focus-within:border-ink focus-within:shadow-[0_0_0_3px_rgb(184_243_74/0.55)] ${error ? '!border-error' : ''}`}
      >
        {value.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-[6px] bg-muted py-0.5 pr-1 pl-2 font-mono text-[13px]">
            {t}
            <button
              type="button"
              onClick={() => onChange(value.filter((v) => v !== t))}
              className="rounded px-1 text-sub hover:bg-line hover:text-ink"
              aria-label={`Remove ${t}`}
            >
              ×
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => add(draft)}
          list={suggestions.length ? `${id}-list` : undefined}
          placeholder={value.length ? '' : placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          className="min-w-[8rem] flex-1 bg-transparent py-0.5 text-[15px] outline-none placeholder:text-sub"
        />
        {suggestions.length > 0 && (
          <datalist id={`${id}-list`}>
            {remaining.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
      </div>
      {remaining.length > 0 && value.length < max && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {remaining.slice(0, 10).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="rounded-[6px] border border-line px-2 py-0.5 font-mono text-[12px] text-sub-strong hover:border-ink hover:text-ink"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
      <Help id={id} hint={hint} error={error} />
    </div>
  );
}

export function Checkbox({
  name,
  checked,
  onChange,
  children,
  error,
}: {
  name: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
  error?: string;
}) {
  const id = useId();
  return (
    <div data-field={name}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-[15px]">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-1 size-4 shrink-0 accent-ink"
        />
        <span>{children}</span>
      </label>
      {error && (
        <p id={`${id}-error`} className="mt-1 ml-7 text-[13px] font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}
