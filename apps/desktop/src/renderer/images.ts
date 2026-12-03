/**
 * Imagens arrastadas ou coladas (D4): nas notas viram imagens da nota; nos terminais viram um
 * arquivo cujo caminho é colado no terminal (o Claude Code anexa a imagem ao ver o caminho).
 */
import { session } from './session.ts';

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;

export const isImageName = (name: string) => IMAGE_EXT.test(name);

/**
 * Arquivos de imagem num arrasto ou numa colagem. H49: texto copiado do Word, Excel, Teams ou de
 * uma página vem junto com uma imagem dele; com texto, a colagem é o texto (não a imagem).
 */
export function imageFiles(dt: DataTransfer | null): File[] {
  if (!dt) return [];
  if (dt.getData('text/plain').trim()) return [];
  return [...dt.files].filter((f) => f.type.startsWith('image/') || isImageName(f.name));
}

export function toBase64(f: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(r.error ?? new Error('não consegui ler a imagem'));
    r.readAsDataURL(f);
  });
}

/** Nome para uma imagem colada (print da tela não tem nome). */
function nameOf(f: File): string {
  if (f.name && isImageName(f.name)) return f.name;
  const ext = f.type.split('/')[1]?.replace('jpeg', 'jpg') ?? 'png';
  return `imagem.${/^[a-z]+$/.test(ext) ? ext : 'png'}`;
}

/** Caminho no disco de uma imagem arrastada (do Explorer) ou, se colada, de uma cópia gravada pelo daemon. */
export async function pathOfImage(f: File): Promise<string> {
  const p = window.regente.pathForFile(f);
  if (p) return p;
  const r = (await session.request('image.save', { data: await toBase64(f), name: nameOf(f) })) as { path: string };
  return r.path;
}

/** Põe imagens numa nota (do disco pelo caminho; colada, pelos bytes). */
export async function addToNote(note: string, files: File[]): Promise<void> {
  for (const f of files) {
    const path = window.regente.pathForFile(f);
    const params = path ? { note, path } : { note, data: await toBase64(f), name: nameOf(f) };
    await session.request('note.image.add', params).catch((e: Error) => session.say(`não consegui pôr a imagem na nota: ${e.message}`));
  }
}

/** Caminho como o terminal deve receber (entre aspas se tiver espaço). */
export const quotePath = (p: string) => (/\s/.test(p) ? `"${p}"` : p);
