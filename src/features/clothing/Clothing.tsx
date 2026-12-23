import type { Garment } from '../../../shared/clothingSchemas';
import { inspectClothing } from '../../ai/inspectClient';
import { TwoItemScan, type ScanProps } from '../compare/TwoItemScan';
import { fields, describe, report, retake } from './description';

export function Clothing(props: ScanProps) {
  return (
    <TwoItemScan<Garment>
      {...props}
      title="Clothing"
      instruction="Clothing. Lay one garment flat and fit it fully in view."
      fields={fields}
      review={describe}
      single={(item) => describe('A', item)}
      report={report}
      inspect={async (image, slot, requestId, signal) => {
        const result = await inspectClothing(
          { task: 'describeClothing', image, slot, requestId },
          signal,
        );
        const retry = retake(result);
        if (retry) return { retry };
        return { item: result.garment, demo: result.mock };
      }}
    />
  );
}
