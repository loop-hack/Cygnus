import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export type ExportJsonResult = 'shared' | 'downloaded' | 'canceled';

function isShareCanceledError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /cancel/i.test(msg);
}

export async function exportJsonFile(
  filename: string,
  jsonContent: string
): Promise<ExportJsonResult> {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '-');

  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: safeName,
      data: jsonContent,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });

    try {
      await Share.share({
        title: safeName,
        files: [written.uri],
        dialogTitle: 'Save or share Cygnus backup',
      });
      return 'shared';
    } catch (err) {
      if (isShareCanceledError(err)) {
        return 'canceled';
      }
      throw err;
    }
  }

  const blob = new Blob([jsonContent], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}