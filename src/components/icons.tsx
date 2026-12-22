/** Line icons (stroke = currentColor) and the small coloured stat icons. */
const I = ({ d, children }: { d?: string; children?: React.ReactNode }) => (
  <svg className="i" viewBox="0 0 24 24" aria-hidden="true">{d ? <path d={d} /> : children}</svg>
);

export const IconProgress = () => <I d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />;
export const IconGarden = () => <I><path d="M6 14h12l-1.5 7h-9Z" /><path d="M12 14V8M12 10c-3 0-4-2-4-4 3 0 4 2 4 4Zm0-1c0-3 2-4 4-4 0 3-2 4-4 4Z" /></I>;
export const IconMore = () => <I><circle cx="5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="19" cy="12" r="1.3" /></I>;
export const IconBack = () => <I d="M15 5l-7 7 7 7" />;
export const IconClose = () => <I d="M6 6l12 12M18 6L6 18" />;
export const IconChevron = () => <I d="M9 5l7 7-7 7" />;
export const IconBook = () => <I><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2Z" /><path d="M4 19V5" /></I>;
export const IconPot = () => <I><path d="M5 9h14l-2 11H7Z" /><path d="M4 6h16v3H4Z" /></I>;
export const IconPen = () => <I d="M4 20h4L19 9l-4-4L4 16Z" />;
export const IconTrash = () => <I d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />;
export const IconUser = () => <I><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4.5 4.5-6.5 8-6.5s7 2 8 6.5" /></I>;
export const IconGoogle = () => (
  <svg className="i" viewBox="0 0 24 24" aria-hidden="true" style={{ stroke: 'none' }}>
    <path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8Z" />
    <path fill="#34A853" d="M12 23c3 0 5.4-1 7.2-2.7l-3.5-2.7c-1 .7-2.2 1-3.7 1-2.8 0-5.2-1.9-6.1-4.5H2.3v2.8A11 11 0 0 0 12 23Z" />
    <path fill="#FBBC05" d="M5.9 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.3a11 11 0 0 0 0 9.8l3.6-2.8Z" />
    <path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.1 1.6l3.1-3.1A11 11 0 0 0 2.3 7.1l3.6 2.8C6.8 7.3 9.2 5.4 12 5.4Z" />
  </svg>
);
export const IconReset = () => <I d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" />;

export const Drop = ({ size = 18, fill = '#5aa8ff' }: { size?: number; fill?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C9 7 5 10.5 5 15a7 7 0 0 0 14 0c0-4.5-4-8-7-13Z" fill={fill} /></svg>
);
export const Jar = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="3" width="12" height="4" rx="1.5" fill="#1f7ae0" /><path d="M5 8h14l-1.4 12.2A2 2 0 0 1 15.6 22H8.4a2 2 0 0 1-2-1.8Z" fill="#5aa8ff" /></svg>
);
export const Flame = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c-4.5 0-7-3-7-6.5C5 11 9 9 10 3c3 2.5 4 5 3.5 8 1.5-.5 2.5-2 2.7-3.5 2 2 3.8 5 3.8 8 0 3.5-3 6.5-8 6.5Z" fill="#ff7a2f" /><path d="M12 22c-2 0-3.2-1.4-3.2-3.2 0-2 1.8-3 2.4-5.3 2 1.3 4 3 4 5.3 0 1.8-1.2 3.2-3.2 3.2Z" fill="#ffc531" /></svg>
);

/** Renders a trusted SVG string produced by our own art modules (never user input). */
export const Art = ({ svg }: { svg: string }) => <span className="art" dangerouslySetInnerHTML={{ __html: svg }} />;
