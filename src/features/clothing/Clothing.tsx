import { useState } from 'react';
import type { ClothingResponse } from '../../../shared/clothingSchemas';
import { framingHint } from '../../ai/framing';
import { describeClothing } from '../../ai/inspectClient';
import { MenuPad, type MenuOption } from '../MenuPad';
import { ScanPad } from '../ScanPad';
import type { FeatureProps } from '../types';
import { contrast, describeGarment } from './report';

type Slot = 'first' | 'second';

const PROBLEMS = {
  unclear: "I can't see the garment clearly.",
  missing: "I can't see a garment.",
  multiple: 'I can see more than one garment. Show one at a time.',
};

/** Clothing mode: describe one garment, and optionally a second one to compare. */
export function Clothing({ videoRef, say, settings, close }: FeatureProps) {
  const [garments, setGarments] = useState<Partial<Record<Slot, ClothingResponse>>>({});
  const [scanning, setScanning] = useState<Slot | null>('first');
  const { first, second } = garments;

  if (scanning || !first) {
    const slot = scanning ?? 'first';
    return (
      <ScanPad
        key={slot}
        title="Clothing"
        label={first || second ? `Scan ${slot} garment` : 'Scan garment'}
        instructions={`Clothing. Lay the ${slot === 'second' ? 'second ' : ''}garment flat in good light and hold the phone above it.`}
        busyMessage="Looking at the garment."
        videoRef={videoRef}
        say={say}
        settings={settings}
        request={async (photo, signal) => {
          const data = await describeClothing({ task: 'describeClothing', ...photo }, signal);
          if (data.outcome === 'readable') return { ok: true, data };
          const hint = data.outcome === 'multiple' ? '' : ` ${framingHint(data.framing)}`;
          return { ok: false, advice: PROBLEMS[data.outcome] + hint };
        }}
        onResult={(data) => {
          setGarments((g) => ({ ...g, [slot]: data }));
          setScanning(null);
        }}
        back={() => (first ? setScanning(null) : close())}
      />
    );
  }

  const demo = first.mock ? 'Demo. ' : '';
  const last = second ?? first;
  const hint =
    settings.framingHints && last.framing
      ? ` For a better photo: ${framingHint(last.framing)}`
      : '';
  const summary =
    demo +
    (second
      ? `First: ${describeGarment(first)} Second: ${describeGarment(second)} ${contrast(first, second)}`
      : describeGarment(first)) +
    hint;
  const options: MenuOption[] = second
    ? [
        { label: 'Hear both again', select: () => void say(summary) },
        { label: 'Retake first garment', select: () => setScanning('first') },
        { label: 'Retake second garment', select: () => setScanning('second') },
      ]
    : [
        { label: 'Compare with a second garment', select: () => setScanning('second') },
        { label: 'Retake this garment', select: () => setScanning('first') },
      ];

  return (
    <MenuPad
      key={second ? 'pair' : 'single'}
      title="Clothing"
      intro={summary}
      say={say}
      settings={settings}
      back={close}
      options={[
        ...options,
        {
          label: 'Start over',
          select: () => {
            setGarments({});
            setScanning('first');
          },
        },
      ]}
    />
  );
}
