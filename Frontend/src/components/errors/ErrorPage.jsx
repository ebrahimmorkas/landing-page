import { useState } from 'react';
import { CheckIcon, CopyIcon } from './icons';

// Colour set per kind of page. Full class names (not built from strings) so
// Tailwind can see them.
const TONES = {
  danger: {
    glow: 'bg-red-200/50 dark:bg-red-500/10',
    badge: 'bg-red-50 text-red-600 ring-red-100 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/20',
    code: 'text-red-600 dark:text-red-400',
    primary: 'bg-red-600 hover:bg-red-500 focus-visible:outline-red-600 text-white',
  },
  warning: {
    glow: 'bg-amber-200/60 dark:bg-amber-500/10',
    badge: 'bg-amber-50 text-amber-600 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20',
    code: 'text-amber-600 dark:text-amber-400',
    primary: 'bg-slate-900 hover:bg-slate-700 focus-visible:outline-slate-900 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200',
  },
};

const ReferenceBox = ({ label, reference }) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. plain http) - the text is still selectable.
    }
  };

  return (
    <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left dark:border-slate-800 dark:bg-slate-900/60">
      <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
      <div className="mt-2 flex items-center gap-3">
        <code className="min-w-0 flex-1 select-all break-all font-mono text-sm text-slate-800 dark:text-slate-200">
          {reference}
        </code>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? 'Copied' : `Copy ${label.toLowerCase()}`}
          className="shrink-0 cursor-pointer rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          {copied ? <CheckIcon className="h-4 w-4 text-emerald-600" /> : <CopyIcon className="h-4 w-4" />}
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Share this with support so they can find exactly what happened.</p>
    </div>
  );
};

/**
 * Shared full-page layout for the Error and Access Denied pages.
 *
 * @param {'danger'|'warning'} props.tone
 * @param {React.ReactNode} props.icon
 * @param {string} props.code         - Small label above the title, e.g. "Error 500".
 * @param {string} props.title
 * @param {string} props.description
 * @param {string} [props.reference]  - Shown in a copyable box when present.
 * @param {string} [props.referenceLabel]
 * @param {string} [props.details]    - Technical details (development only).
 * @param {{label: string, onClick: () => void}} [props.primaryAction]
 * @param {{label: string, onClick: () => void}} [props.secondaryAction]
 * @param {() => void} [props.onDismiss] - Shows a "Dismiss" link when provided.
 */
const ErrorPage = ({
  tone = 'danger',
  icon,
  code,
  title,
  titleId,
  description,
  reference,
  referenceLabel = 'Reference',
  details,
  primaryAction,
  secondaryAction,
  onDismiss,
}) => {
  const colors = TONES[tone] || TONES.danger;

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-white px-4 py-16 dark:bg-slate-950">
      <div aria-hidden="true" className={`pointer-events-none absolute -top-40 left-1/2 h-96 w-[36rem] -translate-x-1/2 rounded-full blur-3xl ${colors.glow}`} />

      <div className="relative w-full max-w-lg text-center">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ring-8 ${colors.badge}`}>
          <span className="block h-8 w-8 [&>svg]:size-full">{icon}</span>
        </div>

        {code && <p className={`mt-8 text-sm font-semibold uppercase tracking-widest ${colors.code}`}>{code}</p>}

        <h1 id={titleId} className="mt-3 text-3xl font-bold tracking-tight text-balance text-slate-900 sm:text-4xl dark:text-white">
          {title}
        </h1>

        {description && (
          <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-pretty text-slate-600 dark:text-slate-400">{description}</p>
        )}

        {reference && <ReferenceBox label={referenceLabel} reference={reference} />}

        {details && (
          <details className="mt-4 rounded-xl border border-slate-200 p-4 text-left dark:border-slate-800">
            <summary className="cursor-pointer text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Technical details (development only)
            </summary>
            <pre className="mt-3 whitespace-pre-wrap break-words font-mono text-xs text-slate-700 dark:text-slate-300">{details}</pre>
          </details>
        )}

        {(primaryAction || secondaryAction) && (
          <div className="mt-8 flex flex-col-reverse justify-center gap-3 sm:flex-row">
            {secondaryAction && (
              <button
                type="button"
                onClick={secondaryAction.onClick}
                className="cursor-pointer rounded-lg px-5 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 transition-colors ring-inset hover:bg-slate-50 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-900"
              >
                {secondaryAction.label}
              </button>
            )}
            {primaryAction && (
              <button
                type="button"
                onClick={primaryAction.onClick}
                className={`cursor-pointer rounded-lg px-5 py-2.5 text-sm font-semibold shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${colors.primary}`}
              >
                {primaryAction.label}
              </button>
            )}
          </div>
        )}

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="mt-6 cursor-pointer text-sm font-medium text-slate-500 underline underline-offset-4 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
};

export default ErrorPage;
