import { useState } from 'react';
import type { ApplianceResponse } from '../../../shared/applianceSchemas';
import { framingHint } from '../../ai/framing';
import { inspectAppliance } from '../../ai/inspectClient';
import { MenuPad } from '../MenuPad';
import { ScanPad } from '../ScanPad';
import type { FeatureProps } from '../types';
import { describeControl, overview } from './report';

/** Appliance mode: reads a control panel. It never says which button to press. */
export function Appliance({ videoRef, say, settings, close }: FeatureProps) {
  const [panel, setPanel] = useState<ApplianceResponse | null>(null);

  if (panel) {
    const hint =
      settings.framingHints && panel.framing
        ? ` For a better photo: ${framingHint(panel.framing)}`
        : '';
    const summary = overview(panel) + hint;
    return (
      <MenuPad
        title="Appliance"
        intro={summary}
        say={say}
        settings={settings}
        back={() => setPanel(null)}
        options={[
          { label: 'Scan again', select: () => setPanel(null) },
          ...panel.controls.map((control) => ({
            label: describeControl(control),
            select: () => void say(describeControl(control)),
          })),
          { label: 'Hear summary', select: () => void say(summary) },
        ]}
      />
    );
  }

  return (
    <ScanPad
      title="Appliance"
      label="Control panel"
      instructions="Appliance. Hold the phone in front of the control panel, about a hand's length away."
      busyMessage="Reading the panel."
      videoRef={videoRef}
      say={say}
      settings={settings}
      request={async (photo, signal) => {
        const data = await inspectAppliance({ task: 'inspectAppliance', ...photo }, signal);
        if (data.outcome === 'readable') return { ok: true, data };
        const reason =
          data.outcome === 'missing' ? "I can't see a control panel." : "I can't read the panel.";
        return { ok: false, advice: `${reason} ${framingHint(data.framing)}` };
      }}
      onResult={(data) => setPanel(data)}
      back={close}
    />
  );
}
