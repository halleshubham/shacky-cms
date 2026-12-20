'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';

export type PopupSize = 'sm' | 'md' | 'lg';
export type PopupPosition = 'center' | 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

interface Props {
  image?: string;
  alt?: string;
  title?: string;
  text?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  size?: PopupSize;
  position?: PopupPosition;
  /** Seconds to wait after page load before showing. */
  delay?: number;
  /** Change this (e.g. when the content changes) to show the popup again to people who closed the old one. */
  id?: string;
  lang?: string;
}

const CLOSE: Record<string, string> = { en: 'Close', mr: 'बंद करा', hi: 'बंद करें' };
const STORAGE = 'site-popup-dismissed';

const WIDTH: Record<PopupSize, string> = { sm: 'w-72', md: 'w-96', lg: 'w-[34rem]' };
const PLACE: Record<PopupPosition, string> = {
  center: 'inset-0 items-center justify-center',
  'bottom-right': 'bottom-0 right-0 items-end justify-end',
  'bottom-left': 'bottom-0 left-0 items-end justify-start',
  'top-right': 'top-0 right-0 items-start justify-end',
  'top-left': 'top-0 left-0 items-start justify-start',
};

/**
 * Configurable announcement popup: optional poster image, title, text and a call-to-action button, in one of three
 * sizes and five positions. Centre shows a modal with a dimmed backdrop; the corner positions show a non-blocking card
 * so the page stays usable. Shown once per browser session (dismissal is remembered until the tab or browser is closed), and again for each new session.
 * On phones every position becomes a bottom sheet / centred card that fits the screen.
 */
export function EventPopup({ image, alt, title, text, ctaLabel, ctaUrl, size = 'md', position = 'center', delay = 1.2, id, lang }: Props) {
  const key = id || image || title || 'popup';
  const modal = position === 'center';
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try { if (sessionStorage.getItem(STORAGE) === key) return; } catch { /* storage blocked: still show */ }
    const timer = setTimeout(() => setOpen(true), Math.max(0, delay) * 1000);
    return () => clearTimeout(timer);
  }, [key, delay]);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    if (modal) closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    if (modal) document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      if (modal) prevFocus?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function dismiss() {
    setOpen(false);
    try { sessionStorage.setItem(STORAGE, key); } catch { /* ignore */ }
  }

  if (!open) return null;
  const closeLabel = CLOSE[(lang || 'en').slice(0, 2)] ?? CLOSE.en;
  const external = !!ctaUrl && /^https?:\/\//i.test(ctaUrl);

  const wrap = (children: React.ReactNode) => {
    if (!ctaUrl) return <>{children}</>;
    return external
      ? <a href={ctaUrl} target="_blank" rel="noopener noreferrer" onClick={dismiss} className="block">{children}</a>
      : <Link href={ctaUrl} onClick={dismiss} className="block">{children}</Link>;
  };

  const card = (
    <div data-popup-card
      className={`relative bg-white text-neutral-900 shadow-2xl max-w-full max-h-[90vh] overflow-y-auto ${WIDTH[size]} ${modal ? '' : 'pointer-events-auto'}`}
      style={{ maxWidth: 'calc(100vw - 2rem)' }}>
      {/* 44px touch target around a small, quiet 28px disc */}
      <button ref={closeRef} type="button" onClick={dismiss} aria-label={closeLabel} data-popup-close
        className="group absolute top-0.5 right-0.5 z-10 grid h-11 w-11 place-items-center !outline-none focus:!outline-none focus-visible:!outline-none">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-neutral-700 shadow-sm ring-1 ring-black/10 backdrop-blur transition group-hover:bg-white group-hover:text-black group-focus-visible:ring-2 group-focus-visible:ring-neutral-900">
          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
        </span>
      </button>
      {image && wrap(
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt={alt || title || ''} className="block w-full h-auto bg-neutral-100" />
      )}
      {(title || text || (ctaLabel && ctaUrl)) && (
        <div className="p-4 space-y-2">
          {title && <h2 className="text-lg font-bold leading-snug pr-8">{title}</h2>}
          {text && <p className="text-sm leading-relaxed whitespace-pre-line">{text}</p>}
          {ctaLabel && ctaUrl && (
            external
              ? <a href={ctaUrl} target="_blank" rel="noopener noreferrer" onClick={dismiss} data-popup-cta
                  className="inline-flex items-center justify-center min-h-[44px] px-5 mt-1 bg-primary text-primary-foreground text-sm font-bold uppercase tracking-wide">{ctaLabel}</a>
              : <Link href={ctaUrl} onClick={dismiss} data-popup-cta
                  className="inline-flex items-center justify-center min-h-[44px] px-5 mt-1 bg-primary text-primary-foreground text-sm font-bold uppercase tracking-wide">{ctaLabel}</Link>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div data-event-popup data-position={position}
      className={`fixed z-[60] flex ${PLACE[position]} ${modal ? 'p-4 bg-black/70' : 'p-3 sm:p-4 pointer-events-none max-sm:top-auto max-sm:bottom-0 max-sm:inset-x-0 max-sm:items-end max-sm:justify-center'}`}
      role={modal ? 'dialog' : 'complementary'} aria-modal={modal ? true : undefined} aria-label={title || alt || 'Announcement'}
      onClick={modal ? (e) => { if (e.target === e.currentTarget) dismiss(); } : undefined}>
      {card}
    </div>
  );
}
