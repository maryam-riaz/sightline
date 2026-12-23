/** QR stickers: made and read on the phone. No photo leaves the device. */
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { LABEL_PREFIX, type Label } from './store';

const SCAN_MAX = 1000;
const TRIES = 6;

/** Read a QR code from the live camera. Several frames, because one can be blurred by a hand shake. */
export async function readQr(video: HTMLVideoElement, signal: AbortSignal): Promise<string | null> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || !video.videoWidth) return null;
  const scale = Math.min(1, SCAN_MAX / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  for (let i = 0; i < TRIES; i++) {
    signal.throwIfAborted();
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(data, canvas.width, canvas.height);
    if (code?.data) return code.data;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  return null;
}

/** Share the printable sticker, or download it where sharing files isn't supported. */
export async function exportSticker(label: Label): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, LABEL_PREFIX + label.id, { width: 600, margin: 4 });
  const sticker = document.createElement('canvas');
  sticker.width = qr.width;
  sticker.height = qr.height + 80;
  const ctx = sticker.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, sticker.width, sticker.height);
  ctx.drawImage(qr, 0, 0);
  // The name in print helps a sighted helper put the sticker on the right item.
  ctx.fillStyle = '#000';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label.name, sticker.width / 2, qr.height + 30, sticker.width - 40);

  const blob = await new Promise<Blob | null>((resolve) => sticker.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No image');
  const file = new File([blob], `sightline-label-${label.id}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled';
      // Sharing was refused: download it instead.
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
