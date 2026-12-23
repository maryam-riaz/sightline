import { useState } from 'react';
import { log } from '../../lib/logger';
import { MenuPad } from '../MenuPad';
import { ScanPad } from '../ScanPad';
import { NamePad } from '../NamePad';
import type { FeatureProps } from '../types';
import { createLabel, loadLabels, matchLabel, NAME_MAX, saveLabels, type Label } from './store';
import { exportSticker, readQr } from './qr';

type Page =
  | { kind: 'home' | 'scan' | 'create' | 'list' }
  | { kind: 'label' | 'rename' | 'delete'; id: string };

const NOT_SAVED = 'This phone could not save the change. Its storage may be full or blocked.';
const PRIVACY =
  'Names are kept only in this browser. They are lost if you clear its data, and other phones will not know them.';

/** Personal Labels: name an item, print its QR sticker, then scan the sticker to hear the name. */
export function Labels({ videoRef, say, settings, close }: FeatureProps) {
  const [labels, setLabels] = useState(loadLabels);
  const [page, setPage] = useState<Page>({ kind: 'home' });
  const [notice, setNotice] = useState('');

  function go(next: Page, feedback = '') {
    setNotice(feedback && feedback + ' ');
    setPage(next);
  }
  function update(next: Label[]): boolean {
    if (!saveLabels(next)) return false;
    setLabels(next);
    return true;
  }
  const pad = { say, settings };
  const home: Page = { kind: 'home' };
  const list: Page = { kind: 'list' };
  const label = 'id' in page ? labels.find((l) => l.id === page.id) : undefined;

  if (page.kind === 'scan')
    return (
      <ScanPad
        title="Personal labels"
        label="Scan label"
        instructions="Scan label. Point the camera at the sticker, about a hand's length away."
        busyMessage="Looking for a label."
        videoRef={videoRef}
        {...pad}
        local={async (video, signal) => {
          const text = await readQr(video, signal);
          if (text === null)
            return {
              ok: false,
              advice: 'No label found. Hold the phone still, then move it a little closer or back.',
            };
          const match = matchLabel(text, labels);
          if (match.kind === 'known') return { ok: true, data: match.label.name };
          return {
            ok: false,
            advice:
              match.kind === 'unknown'
                ? 'This is a Sightline label, but its name is not saved on this phone.'
                : 'This is a different QR code, not a Sightline label. I did not open it.',
          };
        }}
        onResult={(name) => `${name}.`}
        back={() => go(home)}
      />
    );

  if (page.kind === 'create')
    return (
      <NamePad
        title="Create label"
        prompt="What is this item called?"
        typeLabel="Type a name for the item"
        maxLength={NAME_MAX}
        {...pad}
        submit={(name) => {
          const created = createLabel(name);
          if (!update([...labels, created])) return go(home, NOT_SAVED);
          go({ kind: 'label', id: created.id }, 'Label created.');
        }}
        cancel={() => go(home, 'Cancelled.')}
      />
    );

  if (page.kind === 'rename' && label)
    return (
      <NamePad
        title="Rename label"
        prompt={`${label.name}. What is the new name?`}
        typeLabel="Type the new name"
        initial={label.name}
        maxLength={NAME_MAX}
        {...pad}
        submit={(name) => {
          const saved = update(labels.map((l) => (l.id === label.id ? { ...l, name } : l)));
          go({ kind: 'label', id: label.id }, saved ? 'Renamed.' : NOT_SAVED);
        }}
        cancel={() => go({ kind: 'label', id: label.id }, 'Cancelled.')}
      />
    );

  if (page.kind === 'delete' && label)
    return (
      <MenuPad
        key="delete"
        title="Delete label"
        intro={`Delete ${label.name}? Its sticker will stop working.`}
        {...pad}
        back={() => go({ kind: 'label', id: label.id }, 'Kept.')}
        options={[
          { label: 'Keep label', select: () => go({ kind: 'label', id: label.id }, 'Kept.') },
          {
            label: `Delete ${label.name}`,
            select: () => {
              const saved = update(labels.filter((l) => l.id !== label.id));
              go(list, saved ? `${label.name} deleted.` : NOT_SAVED);
            },
          },
        ]}
      />
    );

  if (page.kind === 'label' && label)
    return (
      <MenuPad
        key={label.id}
        title="Label"
        intro={`${notice}${label.name}.`}
        {...pad}
        back={() => go(list)}
        options={[
          {
            label: 'Save sticker to print',
            select: () => {
              exportSticker(label)
                .then((how) =>
                  say(
                    how === 'cancelled'
                      ? 'Sharing cancelled.'
                      : how === 'shared'
                        ? 'Sticker shared. Print it and stick it on the item.'
                        : 'Sticker downloaded. Print it and stick it on the item.',
                  ),
                )
                .catch(() => {
                  log.warn('app.error', { code: 'STICKER' });
                  return say('I could not make the sticker. Please try again.');
                });
            },
          },
          { label: 'Rename', select: () => go({ kind: 'rename', id: label.id }) },
          { label: 'Delete', select: () => go({ kind: 'delete', id: label.id }) },
          { label: 'Back to my labels', select: () => go(list) },
        ]}
      />
    );

  if (page.kind === 'list')
    return (
      <MenuPad
        key="list"
        title="My labels"
        intro={
          notice +
          (labels.length
            ? `My labels. ${labels.length} saved. ${PRIVACY}`
            : 'My labels. Nothing saved yet.')
        }
        {...pad}
        back={() => go(home)}
        options={[
          ...labels.map((l) => ({
            label: l.name,
            select: () => go({ kind: 'label', id: l.id }),
          })),
          { label: 'Create label', select: () => go({ kind: 'create' }) },
        ]}
      />
    );

  return (
    <MenuPad
      key="home"
      title="Personal labels"
      intro={`${notice}Personal labels.`}
      {...pad}
      back={close}
      options={[
        { label: 'Scan label', select: () => go({ kind: 'scan' }) },
        { label: 'Create label', select: () => go({ kind: 'create' }) },
        { label: 'My labels', select: () => go(list) },
      ]}
    />
  );
}
