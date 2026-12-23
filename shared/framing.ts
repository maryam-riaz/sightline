import { z } from 'zod';

/** The only camera adjustments the app ever suggests. Spoken text: src/ai/framing.ts. */
export const FramingSchema = z.enum([
  'hold_still',
  'add_light',
  'reduce_glare',
  'move_back',
  'move_closer',
  'turn_left',
  'turn_right',
  'reframe',
]);
export type Framing = z.infer<typeof FramingSchema>;
