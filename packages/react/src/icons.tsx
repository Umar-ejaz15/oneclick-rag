import type { SVGProps } from "react";

const S = (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p} />
);

export const ChatIcon = () => (
  <S>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" />
    <path d="M8.5 8.5h7M8.5 11.5h4" />
  </S>
);
export const CloseIcon = () => (
  <S>
    <path d="M6 6l12 12M18 6L6 18" />
  </S>
);
export const ChevronDownIcon = () => (
  <S>
    <path d="M6 9l6 6 6-6" />
  </S>
);
export const SendIcon = () => (
  <S strokeWidth={2.2}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </S>
);
export const StopIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor" />
  </svg>
);
export const ClipIcon = () => (
  <S>
    <path d="M20.5 11.5l-8.1 8.1a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" />
  </S>
);
export const CopyIcon = () => (
  <S>
    <rect x="8" y="8" width="12" height="12" rx="2.5" />
    <path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" />
  </S>
);
export const CheckIcon = () => (
  <S>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </S>
);
export const ThumbUpIcon = () => (
  <S>
    <path d="M7 11v9H4.5A1.5 1.5 0 0 1 3 18.5v-6A1.5 1.5 0 0 1 4.5 11zM7 11l4-7.5a2 2 0 0 1 3.7 1.3L14 9h5.2a2 2 0 0 1 2 2.3l-1.1 7A2 2 0 0 1 18.1 20H7" />
  </S>
);
export const ThumbDownIcon = () => (
  <S>
    <path d="M17 13V4h2.5A1.5 1.5 0 0 1 21 5.5v6a1.5 1.5 0 0 1-1.5 1.5zM17 13l-4 7.5a2 2 0 0 1-3.7-1.3L10 15H4.8a2 2 0 0 1-2-2.3l1.1-7A2 2 0 0 1 5.9 4H17" />
  </S>
);
export const RefreshIcon = () => (
  <S>
    <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5" />
  </S>
);
export const ExternalIcon = () => (
  <S>
    <path d="M14 4h6v6M20 4l-9 9M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
  </S>
);
export const ArrowIcon = () => (
  <S>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </S>
);
export const TreeIcon = () => (
  <S>
    <path d="M6 4v16M6 8h6M6 14h6M12 8h6M12 14h6M12 20h6M12 14v6" />
  </S>
);
export const BookIcon = () => (
  <S>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 21H20" />
  </S>
);
export const SearchIcon = () => (
  <S>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </S>
);
export const PersonIcon = () => (
  <S>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M4.5 20c.9-3.6 3.9-5.6 7.5-5.6s6.6 2 7.5 5.6" />
  </S>
);
export const ShieldIcon = () => (
  <S>
    <path d="M12 3l7 3v5.5c0 4.4-3 7.9-7 9.5-4-1.6-7-5.1-7-9.5V6z" />
    <path d="M9 12l2.2 2.2L15.5 10" />
  </S>
);
export const PinIcon = () => (
  <S>
    <path d="M7 4h10M9 4v6l-3 4h12l-3-4V4M12 14v6" />
  </S>
);
export const SparkleIcon = () => (
  <S>
    <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z" />
    <path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
  </S>
);
export const HelpIcon = () => (
  <S>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.6 9.4a2.5 2.5 0 014.8.9c0 1.7-2.4 2.1-2.4 3.6M12 16.8v.1" />
  </S>
);
export const HeadsetIcon = () => (
  <S>
    <path d="M4.5 14v-2a7.5 7.5 0 0115 0v2" />
    <rect x="3.5" y="13" width="4" height="6" rx="1.6" />
    <rect x="16.5" y="13" width="4" height="6" rx="1.6" />
    <path d="M18.5 19c0 1.2-1.5 2-4 2" />
  </S>
);
