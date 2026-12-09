import type { ReactNode } from 'react'

const wrap = (children: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

export const Icons = {
  feed: wrap(<><path d="M5 11h14a7 7 0 0 1-14 0z" /><path d="M12 4v4" /><path d="M8 6l1 2" /><path d="M16 6l-1 2" /></>),
  treat: wrap(<><circle cx="12" cy="13" r="7" /><path d="M12 6c0-2 1-3 3-3" /></>),
  clean: wrap(<><path d="M14 3l-4 10" /><path d="M6 13h8l2 8H4z" /></>),
  medicine: wrap(<><rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-35 12 12.5)" /><path d="M10 8l5 7" /></>),
  lights: wrap(<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z" />),
  train: wrap(<><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1" /></>),
  battle: wrap(<><path d="M4 20l10-10" /><path d="M14 4h6v6l-6 0z" /><path d="M20 20L10 10" /><path d="M4 4h6v6" /></>),
  status: wrap(<><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 8h.01" /></>),
  journal: wrap(<><path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z" /><path d="M4 17a3 3 0 0 1 3-3h11" /><path d="M8 8h6" /></>),
}
