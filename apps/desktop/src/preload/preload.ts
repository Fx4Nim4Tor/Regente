/**
 * Ponte mínima entre a janela isolada e o processo principal: o endereço e o
 * token da ponte da UI e o seletor de pasta. Nada de Node na janela.
 */
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('regente', {
  connection: (): Promise<{ url: string; token: string }> => ipcRenderer.invoke('regente:connection'),
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke('regente:pick-folder'),
});
