import type { ReactNode } from 'react';

/** The tooth's outline: the mark, the loader and the launch screen draw it. */
export const TOOTH_PATH =
  'M16 10C10 10 8 16 8 22C8 30 12 34 14 42C16 50 18 56 22 56C26 56 26 46 28 42C29 40 31 38 32 38C33 38 35 40 36 42C38 46 38 56 42 56C46 56 48 50 50 42C52 34 56 30 56 22C56 16 54 10 48 10C42 10 38 14 32 14C26 14 22 10 16 10Z';
export const STAR_PATH = 'M53 1L55 6.5L60.5 8.5L55 10.5L53 16L51 10.5L45.5 8.5L51 6.5Z';

/** The tooth with its star: the Siso mark (agenda-screens README, Look). */
export function ToothMark({ size, star = '#FFC94A' }: { size: number; star?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d={TOOTH_PATH} fill="#7C5CFF" />
      <path d={STAR_PATH} fill={star} />
    </svg>
  );
}

export function GoogleMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z"
        fill="#FBBC05"
      />
      <path
        d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6Z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function LockMark() {
  return (
    <svg
      width="36"
      height="36"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#6B4A00"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export function SettingsMark() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#2A1E5C"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </svg>
  );
}

/** A line icon on a 24-unit grid, as the captures draw them. */
function LineIcon({
  size,
  stroke,
  width = 2,
  children,
}: {
  size: number;
  stroke: string;
  width?: number;
  children: ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function PlusMark({ size = 20 }: { size?: number }) {
  return (
    <LineIcon size={size} stroke="currentColor" width={2.5}>
      <path d="M12 5v14M5 12h14" />
    </LineIcon>
  );
}

export function CloseMark() {
  return (
    <LineIcon size={20} stroke="currentColor" width={2.5}>
      <path d="M6 6l12 12M18 6L6 18" />
    </LineIcon>
  );
}

export function ChevronMark({ direction }: { direction: 'left' | 'right' }) {
  return (
    <LineIcon size={20} stroke="currentColor" width={2.5}>
      <path d={direction === 'left' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
    </LineIcon>
  );
}

/** Overlap (capture 10). */
export function WarningMark() {
  return (
    <LineIcon size={28} stroke="#6B4A00">
      <path d="M12 3L2 20h20L12 3Z" />
      <path d="M12 10v4M12 17.5v.5" />
    </LineIcon>
  );
}

/** Already saved (capture 11). */
export function SavedMark() {
  return (
    <LineIcon size={28} stroke="#0F6B4F">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l2.5 2.5L16 9.5" />
    </LineIcon>
  );
}

/** No answer (capture 12); larger on the agenda's failed load (capture 07). */
export function NoSignalMark({ size = 28 }: { size?: number }) {
  return (
    <LineIcon size={size} stroke="#B42318">
      <path d="M2 8.5a15 15 0 0 1 20 0" />
      <path d="M5.5 12a10 10 0 0 1 13 0" />
      <path d="M9 15.5a5 5 0 0 1 6 0" />
      <path d="M3 3l18 18" />
    </LineIcon>
  );
}

/** Session ended (capture 13). */
export function SessionMark() {
  return (
    <LineIcon size={28} stroke="#4B36B8">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </LineIcon>
  );
}

/** "Ligar" (capture 04). */
export function PhoneMark({ size = 18 }: { size?: number }) {
  return (
    <LineIcon size={size} stroke="currentColor">
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
    </LineIcon>
  );
}

/** "WhatsApp" (capture 04). */
export function ChatMark({ size = 18 }: { size?: number }) {
  return (
    <LineIcon size={size} stroke="currentColor">
      <path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-5A8.5 8.5 0 1 1 21 11.5Z" />
    </LineIcon>
  );
}

/** The next appointment's line (capture 06). */
export function CalendarMark() {
  return (
    <LineIcon size={20} stroke="#4B36B8">
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </LineIcon>
  );
}

/** "Tentar de novo" (capture 07). */
export function RetryMark() {
  return (
    <LineIcon size={18} stroke="currentColor" width={2.5}>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </LineIcon>
  );
}

/** "Mover para outro horário" (capture 08). */
export function MoveMark() {
  return (
    <LineIcon size={22} stroke="#4B36B8">
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </LineIcon>
  );
}

/** "Corrigir nome, telefone ou duração" (capture 08). */
export function PencilMark() {
  return (
    <LineIcon size={22} stroke="#4B36B8">
      <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
    </LineIcon>
  );
}

/** "Cancelar consulta" (capture 08). */
export function CancelMark() {
  return (
    <LineIcon size={22} stroke="currentColor">
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9l6 6M15 9l-6 6" />
    </LineIcon>
  );
}

/** "Faltou" (capture 08). */
export function PersonMark() {
  return (
    <LineIcon size={22} stroke="currentColor">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </LineIcon>
  );
}

/** "Desfazer falta" (capture 17). */
export function UndoMark() {
  return (
    <LineIcon size={22} stroke="#4B36B8">
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </LineIcon>
  );
}

/** A note: the "Faltou" disclaimer and the Cancelados note (captures 16 and 17). */
export function InfoMark() {
  return (
    <LineIcon size={22} stroke="currentColor">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v.5M12 11v5" />
    </LineIcon>
  );
}

/** Arquivar (capture 19). */
export function ArchiveMark() {
  return (
    <LineIcon size={28} stroke="#6B4A00">
      <rect x="3" y="4" width="18" height="5" rx="1.5" />
      <path d="M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4" />
    </LineIcon>
  );
}

/** The assistant's mark: the logo's yellow star on índigo (assistant screens README). */
export function AssistantMark({ size = 32 }: { size?: number }) {
  const star = Math.round(size * 0.56);
  return (
    <span className="assistant-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={star} height={star} viewBox="0 0 24 24">
        <path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4Z" fill="#FFC94A" />
      </svg>
    </span>
  );
}

/** "Colar mensagem" (capture 03). */
export function ClipboardMark() {
  return (
    <LineIcon size={20} stroke="currentColor">
      <rect x="8" y="3" width="8" height="4" rx="1" />
      <path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" />
    </LineIcon>
  );
}

/** The image controls: "Anexar print", "Print" and the bars' image buttons (captures 01, 03, 04). */
export function ImageMark({ size = 20 }: { size?: number }) {
  return (
    <LineIcon size={size} stroke="currentColor" width={1.8}>
      {/* Landscape, as the captures draw it: about 18 × 16 at 20 px. */}
      <rect x="1.5" y="3" width="21" height="18" rx="3" />
      <circle cx="8" cy="9.5" r="2" />
      <path d="m22.5 16.5-5.5-5.5L5 21" />
    </LineIcon>
  );
}

/** The reply box's send button (capture 06). */
export function ArrowMark() {
  return (
    <LineIcon size={20} stroke="currentColor" width={2.5}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </LineIcon>
  );
}

/** The assistant cannot help now (captures 16 and 17). */
export function AlertMark({ size = 22 }: { size?: number }) {
  return (
    <LineIcon size={size} stroke="currentColor">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16.5v.5" />
    </LineIcon>
  );
}
