/**
 * Ponte mínima entre a janela isolada e o processo principal: o endereço e o
 * token da ponte da UI, o seletor de pasta e o tema (para as cores dos botões
 * nativos da janela). Nada de Node na janela.
 */
import { contextBridge, ipcRenderer, webUtils } from 'electron';

contextBridge.exposeInMainWorld('regente', {
  platform: process.platform,
  connection: (): Promise<{ url: string; token: string }> => ipcRenderer.invoke('regente:connection'),
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke('regente:pick-folder'),
  setTheme: (theme: 'light' | 'dark'): void => ipcRenderer.send('regente:theme', theme),
  /** Modelo de workspace (C3): salvar devolve o caminho escolhido (nulo se cancelou). */
  saveTemplate: (name: string, text: string): Promise<string | null> => ipcRenderer.invoke('regente:save-template', name, text),
  openTemplate: (): Promise<{ name: string; text: string } | null> => ipcRenderer.invoke('regente:open-template'),
  /** Portais (C4): captura de tela (PNG em base64) e modo celular, pelo id do webContents do portal. */
  capturePortal: (id: number): Promise<string> => ipcRenderer.invoke('regente:portal-capture', id),
  /** Anexos (C5): escolher arquivos, caminho de um arquivo arrastado para a janela, abrir no programa padrão. */
  pickFiles: (): Promise<string[]> => ipcRenderer.invoke('regente:pick-files'),
  pathForFile: (file: File): string => webUtils.getPathForFile(file),
  openAttachment: (ws: string, id: string, name: string): Promise<string> => ipcRenderer.invoke('regente:open-attachment', ws, id, name),
  setPortalDevice: (id: number, device: string, landscape: boolean, reload = false): Promise<boolean> => ipcRenderer.invoke('regente:portal-device', id, device, landscape, reload),
});
