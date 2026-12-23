import type { Mode } from '../../shared/schemas';
import { requestVoice } from '../input/padCommands';
import type { Say } from '../output/say';
import type { Settings } from '../settings/settings';
import { MenuPad } from './MenuPad';
import type { FeatureId } from './types';

const FEATURES: readonly { id: Exclude<FeatureId, 'menu'>; label: string }[] = [
  { id: 'shopping', label: 'Shopping' },
  { id: 'find', label: 'Find an object' },
  { id: 'compare', label: 'Compare products' },
  { id: 'appliance', label: 'Appliance panel' },
  { id: 'clothing', label: 'Clothing' },
  { id: 'labels', label: 'Personal labels' },
];

interface Props {
  say: Say;
  settings: Settings;
  open: (id: FeatureId) => void;
  setMode: (mode: Mode) => void;
  close: () => void;
}

/** Every mode in one spoken list. */
export function ModesMenu({ say, settings, open, setMode, close }: Props) {
  return (
    <MenuPad
      title="Modes"
      intro="Modes menu. In any mode, tap with two fingers for a voice command."
      say={say}
      settings={settings}
      back={close}
      options={[
        { label: 'Voice command', select: requestVoice },
        ...FEATURES.map(({ id, label }) => ({ label, select: () => open(id) })),
        { label: 'Describe', select: () => setMode('describe') },
        { label: 'Read', select: () => setMode('read') },
      ]}
    />
  );
}
