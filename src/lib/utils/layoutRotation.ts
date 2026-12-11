/** Keep corner-origin geometry anchored to its effective footprint after a layout turn. */
export function layoutRotation(rotation: number, width: number, depth: number) {
  const turn = ((rotation % 360) + 360) % 360;
  return {
    angle: turn * Math.PI / 180,
    x: turn === 90 || turn === 180 ? width : 0,
    z: turn === 180 || turn === 270 ? -depth : 0
  };
}
