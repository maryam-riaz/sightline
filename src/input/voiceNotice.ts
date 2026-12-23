const KEY = 'sightline.voiceNotice';
let heard = false; // for browsers that block storage: once per visit

/** True once the online-processing notice has been spoken on this phone. The first call says it. */
export function voiceNoticeHeard(): boolean {
  if (heard) return true;
  heard = true;
  try {
    if (localStorage.getItem(KEY)) return true;
    localStorage.setItem(KEY, '1');
  } catch {
    /* storage blocked */
  }
  return false;
}
