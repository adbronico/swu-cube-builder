// Copying, downloading and sharing cubes.
import { FORMATS, type Format } from '../logic/lists.ts';
import { cubeFromHash, cubeToHash, fitsInLink, isCubeHash } from '../logic/share.ts';
import type { Cube } from '../types.ts';
import { openDialog } from './dialog.ts';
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

export function downloadText(text: string, name: string, extension: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text]));
  link.download = `${name.replace(/[^\w -]/g, '').trim() || 'cube'}.${extension}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function download(cube: Cube, format: Format): void {
  const mark = format === 'csv' ? '\ufeff' : ''; // makes Excel read accents correctly
  downloadText(mark + FORMATS[format].write(cube), cube.name, format);
}

export async function shareCube(cube: Cube): Promise<void> {
  const hash = cubeToHash(cube);
  if (!fitsInLink(hash)) {
    toast('This cube is too large for a link. Use Export to share a JSON backup instead.');
    return;
  }
  const link = location.href.split('#')[0] + hash;
  if (await copyText(link)) {
    toast('Link copied. Whoever opens it gets their own copy.');
  } else {
    openDialog({ kind: 'link', link });
  }
}

/** If the page was opened from a share link, offers to add that cube. */
export function openSharedCube(onAdded: () => void): void {
  if (!isCubeHash(location.hash)) {
    return;
  }
  const shared = cubeFromHash(location.hash);
  history.replaceState(null, '', location.pathname + location.search);
  if (shared) {
    openDialog({ kind: 'sharedCube', ...shared, onAdded });
  } else {
    toast('That cube link is incomplete or damaged.');
  }
}
