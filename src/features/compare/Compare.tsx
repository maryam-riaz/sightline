import type { Product } from '../../../shared/productSchemas';
import { inspectProduct } from '../../ai/inspectClient';
import { TwoItemScan, type ScanProps } from './TwoItemScan';
import { fields, report, review } from './comparison';

export function Compare(props: ScanProps) {
  return (
    <TwoItemScan<Product>
      {...props}
      title="Compare products"
      instruction="Compare. Show one product label."
      fields={fields}
      review={review}
      report={(index, a, b) => report(fields[index], a, b)}
      inspect={async (image, slot, requestId, signal) => {
        const result = await inspectProduct(
          { task: 'readProductFields', image, slot, requestId },
          signal,
        );
        if (result.confidence !== 'high' || !Object.values(result.product).some(Boolean))
          return { retry: 'Label unclear. Move closer and hold still.' };
        return { item: result.product, demo: result.mock };
      }}
    />
  );
}
