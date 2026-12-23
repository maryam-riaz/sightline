import type { ApplianceResponse, Control } from '../../../shared/applianceSchemas';

function place({ row, column }: Control): string {
  if (row === 'middle' && column === 'center') return 'in the middle';
  if (row === 'middle') return `on the ${column}`;
  return column === 'center' ? `at the ${row}` : `at the ${row} ${column}`;
}

const STATES: Record<Control['state'], string> = {
  lit: 'lit',
  selected: 'selected',
  unlit: 'not lit',
  unclear: "can't tell if it is on",
};

/** "Quick Wash, at the top left, lit." */
export function describeControl(control: Control): string {
  return `${control.label}, ${place(control)}, ${STATES[control.state]}`;
}

/** What the panel shows now. Printed options are only counted, so they never sound switched on. */
export function overview({ display, controls, confidence, mock }: ApplianceResponse): string {
  const on = controls.filter((c) => c.state === 'lit' || c.state === 'selected');
  const parts = [
    display ? `The display shows ${display}.` : 'No readable display.',
    on.length
      ? on.map((c) => `${c.label} is ${c.state}.`).join(' ')
      : "I can't see which option is on.",
    controls.length === 1 ? '1 label found.' : `${controls.length} labels found.`,
  ];
  return (
    (mock ? 'Demo. ' : '') + (confidence === 'high' ? '' : 'I am not certain. ') + parts.join(' ')
  );
}
