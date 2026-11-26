/**
 * Ponte mínima entre a janela isolada e o processo principal: o endereço e o
 * token da ponte da UI, o seletor de pasta e o tema (para as cores dos botões
 * nativos da janela). Nada de Node na janela.
 */
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('regente', {
  platform: process.platform,
  connection: (): Promise<{ url: string; token: string }> => ipcRenderer.invoke('regente:connection'),
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke('regente:pick-folder'),
  setTheme: (theme: 'light' | 'dark'): void => ipcRenderer.send('regente:theme', theme),
});
