import { useState } from 'react';
import type { InspectionResponse } from '../../../shared/inspectionSchemas';
import { capitalize } from '../../ai/format.common';
import { centeringHint, framingHint } from '../../ai/framing';
import { inspectImage } from '../../ai/inspectClient';
import { MenuPad } from '../MenuPad';
import { ScanPad } from '../ScanPad';
import { NamePad } from '../NamePad';
import type { FeatureProps } from '../types';

const TARGETS = [
  'keys',
  'phone',
  'glasses',
  'wallet',
  'bag',
  'mug',
  'bottle',
  'remote control',
  'door',
  'chair',
];

function report(result: InspectionResponse, target: string, extraHints: boolean): string {
  const demo = result.mock ? 'Demo. ' : '';
  if (result.outcome === 'visible' && result.position) {
    const where = result.position === 'center' ? 'in the middle' : `on the ${result.position}`;
    const hint = extraHints ? centeringHint(result.position) : '';
    return `${demo}${capitalize(target)}, ${where}. ${hint}`.trim();
  }
  const reason =
    result.outcome === 'absent'
      ? `I can't see ${target} in this photo.`
      : `I'm not sure if ${target} is in this photo.`;
  return `${demo}${reason} ${framingHint(result.framing)}`;
}

/** Find mode: choose an object, then scan until it is found. The object stays chosen between photos. */
export function Find({
  videoRef,
  say,
  settings,
  close,
  initialTarget,
}: FeatureProps & { initialTarget: string }) {
  const [target, setTarget] = useState(initialTarget);
  const [naming, setNaming] = useState(false);

  if (naming)
    return (
      <NamePad
        title="Find"
        prompt="What should I find?"
        typeLabel="Type what to find"
        maxLength={80}
        say={say}
        settings={settings}
        submit={(name) => {
          setTarget(name.replace(/^(my|the|an?) /i, '').toLowerCase());
          setNaming(false);
        }}
        cancel={() => setNaming(false)}
      />
    );

  if (!target)
    return (
      <MenuPad
        title="Find"
        intro="Find. What are you looking for?"
        say={say}
        settings={settings}
        back={close}
        options={[
          ...TARGETS.map((name) => ({ label: capitalize(name), select: () => setTarget(name) })),
          { label: 'Say another object', select: () => setNaming(true) },
        ]}
      />
    );

  return (
    <ScanPad
      title="Find"
      label={capitalize(target)}
      instructions={`Finding ${target}. Point the phone around you.`}
      busyMessage={`Looking for ${target}.`}
      videoRef={videoRef}
      say={say}
      settings={settings}
      request={async (photo, signal) => {
        const data = await inspectImage({ task: 'findTarget', target, ...photo }, signal);
        return data.outcome === 'visible'
          ? { ok: true, data }
          : { ok: false, advice: report(data, target, settings.framingHints) };
      }}
      onResult={(data) => report(data, target, settings.framingHints)}
      back={() => setTarget('')}
    />
  );
}
