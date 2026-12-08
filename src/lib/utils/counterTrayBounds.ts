import { getCounterTrayDimensions } from '$lib/models/box';
import type { CounterTrayParams } from '$lib/models/counterTray';
import type { CounterShape } from '$lib/types/project';

export function getCounterRequiredDimensions(params: CounterTrayParams, shapes: CounterShape[]) {
  return getCounterTrayDimensions(
    { ...params, trayWidthOverride: 0, trayDepthOverride: 0, trayHeightOverride: 0 },
    shapes
  );
}

export function assertCounterTrayBounds(params: CounterTrayParams, shapes: CounterShape[]) {
  const required = getCounterRequiredDimensions(params, shapes);
  const axes = [
    ['Width', 'trayWidthOverride', 'width'],
    ['Depth', 'trayDepthOverride', 'depth'],
    ['Height', 'trayHeightOverride', 'height']
  ] as const;
  for (const [label, key, axis] of axes) {
    const fixed = params[key];
    if (fixed != null && (!Number.isFinite(fixed) || fixed < 0))
      throw new Error(`${label} must be a positive measurement or Auto.`);
    if (fixed && required[axis] > fixed + 1e-6)
      throw new Error(
        `${label}: this content requires ${required[axis].toFixed(2)} mm, but the fixed exterior size is ${fixed.toFixed(2)} mm. Increase the size or move the excess to another token tray.`
      );
  }
}
