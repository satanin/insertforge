import type { GlobalSettings } from '$lib/types/project';

/** Layout rotation is independent of print orientation; try both flat orientations. */
export function assertPrinterBed(
  dimensions: { width: number; depth: number },
  settings?: GlobalSettings
) {
  const width = settings?.printerBedWidth;
  const depth = settings?.printerBedDepth;
  if (!width || !depth) return;
  const margin = settings?.printerBedMargin ?? 0;
  if (![width, depth, margin].every(Number.isFinite) || margin < 0 || width <= 2 * margin || depth <= 2 * margin)
    throw new Error('Printer bed margin leaves no usable print area.');
  const usableWidth = width - 2 * margin;
  const usableDepth = depth - 2 * margin;
  const fits = (x: number, y: number) => x <= usableWidth + 1e-6 && y <= usableDepth + 1e-6;
  if (!fits(dimensions.width, dimensions.depth) && !fits(dimensions.depth, dimensions.width))
    throw new Error(
      `Printer bed: this tray measures ${dimensions.width.toFixed(2)} × ${dimensions.depth.toFixed(2)} mm; usable area is ${usableWidth.toFixed(2)} × ${usableDepth.toFixed(2)} mm. Split content into two token trays.`
    );
}
