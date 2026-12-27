// Copying, downloading and sharing cubes.
import { FORMATS, type Format } from '../logic/lists.ts';
import type { Cube } from '../types.ts';
import { openDialog } from './dialog.ts';
import { claimStarter, openedCube } from './store.ts';
import { toast } from './toast.ts';

/** Gives false if the browser does not allow it, as on plain http. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function downloadFile(
  content: string | Uint8Array<ArrayBuffer>,
  name: string,
  extension: string,
): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content]));
  link.download = `${name.replace(/[^\p{L}\p{N}_ -]/gu, '').trim() || 'cube'}.${extension}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function download(cube: Cube, format: Format): void {
  const { write, extension } = FORMATS[format];
  const content = write(cube);
  const mark = '\ufeff'; // makes Excel read accents correctly
  downloadFile(format === 'csv' ? mark + content : content, cube.name, extension);
}

/** Phones have a share menu of their own, which leads straight to a chat. On a PC, copying is quicker. */
const hasShareMenu = () => 'share' in navigator && matchMedia('(pointer: coarse)').matches;

/** Shares the link to a cube, given the part of the address that leads to it. */
export async function shareLink(name: string, hash: string): Promise<void> {
  const link = location.href.split('#')[0] + hash;
  if (hasShareMenu()) {
    try {
      await navigator.share({ title: name, url: link });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return; // the person closed the menu
      }
      // The menu did not open, so copy the link instead.
    }
  }

  if (await copyText(link)) {
    toast('Link copied. Whoever opens it can look at the cube.');
  } else {
    openDialog({ kind: 'link', link });
  }
}

/** Opens the window for sharing the open cube. */
export function openShare(): void {
  claimStarter(); // it may get another id while the window is open otherwise
  openDialog({ kind: 'share', id: openedCube().id });
}
