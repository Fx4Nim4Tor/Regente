import '@xyflow/react/dist/style.css';
import '@xterm/xterm/css/xterm.css';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { session } from './session.ts';
import { initTheme } from './theme.ts';

initTheme();
createRoot(document.getElementById('root') as HTMLElement).render(<App />);
session.start();
