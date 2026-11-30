/** Ícones de traço (24×24), desenhados aqui; sem biblioteca de ícones. */
const PATHS = {
  select: 'M6 3l12 7-5.5 1.6L10 17z',
  terminal: 'M3 6a2 2 0 012-2h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2zM7 10l3 2-3 2M12 15h5',
  note: 'M5 4h14v11l-5 5H5zM14 20v-5h5',
  clip: 'M20 11l-8 8a5 5 0 01-7-7l8-8a3.5 3.5 0 015 5l-8 8a2 2 0 01-3-3l7-7',
  pencil: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  globe: 'M3 12a9 9 0 1018 0 9 9 0 10-18 0M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18',
  sidebar: 'M3 6a2 2 0 012-2h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2zM9 4v16',
  chat: 'M4 5h16v11H9l-5 4z',
  sun: 'M8 12a4 4 0 108 0 4 4 0 10-8 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  moon: 'M20 14A8 8 0 1110 4a7 7 0 0010 10z',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  folder: 'M3 6h6l2 2h10v11H3z',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM9 13a3 3 0 106 0 3 3 0 10-6 0',
  // Editor do print (H10).
  marker: 'M15 4l5 5-8 8H7v-5zM7 17l-3 3h6M12.5 6.5l5 5',
  arrow: 'M5 19L19 5M10 5h9v9',
  square: 'M5 5h14v14H5z',
  eraser: 'M8 20l-4-4L14 6l6 6-8 8zM20 20H8M9 11l6 6',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  close: 'M6 6l12 12M18 6L6 18',
  compose: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  send: 'M12 19V5M6 11l6-6 6 6',
  arrange: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  chevron: 'M7 10l5 5 5-5',
  branch: 'M6 7v10M4 5a2 2 0 104 0 2 2 0 10-4 0M4 19a2 2 0 104 0 2 2 0 10-4 0M16 7a2 2 0 104 0 2 2 0 10-4 0M18 9c0 4-6 4-12 8',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9.5a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5',
  back: 'M15 6l-6 6 6 6',
  forward: 'M9 6l6 6-6 6',
  reload: 'M20 12a8 8 0 11-2.3-5.7M20 4v5h-5',
  rotate: 'M7 4h7a2 2 0 012 2v12a2 2 0 01-2 2H7a2 2 0 01-2-2V6a2 2 0 012-2zM20 9a6 6 0 01-1 7M20 9l-2.5.5M20 9l.5 2.5',
  phone: 'M7 3h10a1 1 0 011 1v16a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2',
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5',
  gauge: 'M4 17a8 8 0 1116 0M12 17l4.5-5.5',
  share: 'M5 12a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0M15 6a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0M15 18a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0M9.7 10.8l5.6-3.2M9.7 13.2l5.6 3.2',
  keyboard: 'M3 7h18v10H3zM7 10.5h1M11 10.5h1M15 10.5h1M7.5 14h9',
  exit: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  // Biblioteca de skills (F2) e as categorias.
  skills: 'M4 5a2 2 0 012-2h13v15H6a2 2 0 00-2 2zM4 20V5M8.5 7.5h6M8.5 11h4',
  flask: 'M9.5 3h5M10.5 3v6.2L5.3 18a2 2 0 001.7 3h10a2 2 0 001.7-3l-5.2-8.8V3M7.6 15h8.8',
  doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  vault: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
  graph: 'M6 7a2 2 0 100-.1M18 6a2 2 0 100-.1M12 18a2 2 0 100-.1M7.5 8l3.5 8.5M16.5 7.5L13 16.5M8 6.5h8',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  code: 'M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14',
  palette: 'M12 3a9 9 0 100 18c1.1 0 1.6-.8 1.6-1.6 0-1-1-1.4-1-2.4 0-.9.8-1.5 2-1.5H17a4 4 0 004-4C21 6.9 17 3 12 3zM7.5 12h.01M9.5 7.5h.01M14.5 7.5h.01',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  search: 'M10.5 17a6.5 6.5 0 110-13 6.5 6.5 0 010 13zM20 20l-4.6-4.6',
  warn: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  // Skills no estilo do VS Code (G2): categorias novas, estrelas e instalações.
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z',
  megaphone: 'M4 10v4h3l6 4V6L7 10zM16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11',
  film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4',
  shield: 'M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6zM9 12l2 2 4-4',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z',
  download: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  bolt: 'M13 3L5 13.5h6L10 21l8-10.5h-6z',
  play: 'M8 5.5v13l10.5-6.5z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
