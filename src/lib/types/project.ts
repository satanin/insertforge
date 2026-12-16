import type { CardDividerTrayParams } from '$lib/models/cardDividerTray';
import type { CardStorageParams } from '$lib/models/cardStorageTray';
import type { CardDrawTrayParams } from '$lib/models/cardTray';
import type { CardWellTrayParams } from '$lib/models/cardWellTray';
import type { CounterTrayParams } from '$lib/models/counterTray';
import type { CupTrayParams } from '$lib/models/cupTray';
import type { MiniatureRackParams } from '$lib/models/miniatureRack';
import type { TileTrayParams } from '$lib/models/tileTray';
import type { ShelfPrintVolume } from '$lib/models/shelfManufacturing';

// Base shape types for counter shapes
export type CounterBaseShape = 'rectangle' | 'roundedRectangle' | 'square' | 'circle' | 'hex' | 'triangle';
export type CounterShapeCategory = 'counter' | 'playerBoard' | 'tile';

// Counter shape definition (global, referenced by ID)
export interface CounterShape {
  id: string;
  name: string;
  category?: CounterShapeCategory;
  baseShape: CounterBaseShape;
  width: number;
  length: number;
  thickness: number; // Counter thickness in mm
  cornerRadius?: number; // Triangle or rounded rectangle; rounded rectangles default to a capsule
  pointyTop?: boolean; // For hex shapes
}

// Card size definition (global, referenced by ID)
export interface CardSize {
  id: string;
  name: string;
  width: number; // Sleeved width in mm
  length: number; // Sleeved length in mm
  thickness: number; // Sleeved thickness in mm
  sleeveThicknesses?: CardSleeveThicknesses; // Runtime projection; not stored in the catalogue
}

export type ProjectCardSleeve = 'none' | 'normal' | 'premium';
export type CardSleeveThicknesses = Record<ProjectCardSleeve, number>;
export interface CardSleeveSelection {
  sleeve?: ProjectCardSleeve;
  cardThicknessOverride?: number; // Preserves historical measured thicknesses
}

// Base tray interface shared by all tray types
interface BaseTray {
  inventoryAssignments?: InventoryAssignment[];
  id: string;
  name: string;
  color: string;
  rotationOverride?: 'auto' | 0 | 90; // User can force rotation: 'auto' = algorithm decides, 0 = no rotation, 90 = rotated
  showEmboss?: boolean; // Whether to emboss the tray name on the bottom (default: true)
  autoHeight?: boolean; // Whether the tray should grow to match its layer/box height (default: true)
}

// Visual-only board item for layer planning
export interface Board {
  inventoryAssignments?: InventoryAssignment[];
  id: string;
  name: string;
  color: string;
  width: number;
  depth: number;
  height: number;
}

export interface LayeredBoxLayer {
  id: string;
  name: string;
  fillSolidEmpty?: boolean;
  edgeReliefEnabled?: boolean;
  manualLayout?: ManualLooseTrayPlacement[];
  sections: LayeredBoxSection[];
}

export type LayeredBoxSectionType = 'counter' | 'cardDraw' | 'cardDivider' | 'cardWell' | 'cup' | 'playerBoard';

export interface LayeredBoxSection {
  inventoryAssignments?: InventoryAssignment[];
  id: string;
  type: LayeredBoxSectionType;
  name: string;
  color?: string;
  counterParams?: CounterTrayParams;
  cardDrawParams?: CardDrawTrayParams;
  cardDividerParams?: CardDividerTrayParams;
  cardWellParams?: CardWellTrayParams;
  cupParams?: CupTrayParams;
}

export interface LayeredBox {
  id: string;
  name: string;
  layers: LayeredBoxLayer[];
  tolerance: number;
  wallThickness: number;
  floorThickness: number;
  lidParams: LidParams;
  customWidth?: number;
  customDepth?: number;
  customBoxHeight?: number;
}

// Counter tray for cardboard counter tokens
export interface CounterTray extends BaseTray {
  type: 'counter';
  params: CounterTrayParams;
}

// Card draw tray for drawing cards (face down, sloped floor, finger cutout)
export interface CardDrawTray extends BaseTray {
  type: 'cardDraw';
  params: CardDrawTrayParams;
}

// Card divider tray for card storage (cards standing on edge in multiple stacks)
export interface CardDividerTray extends BaseTray {
  type: 'cardDivider';
  params: CardDividerTrayParams;
  showStackLabels?: boolean; // Whether to emboss stack labels on floor (default: true)
}

// Cup tray for loose game components (dice, tokens, meeples) in bowl-shaped cups
export interface CupTray extends BaseTray {
  type: 'cup';
  params: CupTrayParams;
}

// Card well tray for flat-laid cards in a grid of cutouts
export interface CardWellTray extends BaseTray {
  type: 'cardWell';
  params: CardWellTrayParams;
}

export interface MiniatureRackTray extends BaseTray {
  type: 'miniatureRack';
  params: MiniatureRackParams;
}

export interface TileTray extends BaseTray {
  type: 'tile';
  params: TileTrayParams;
}

// Legacy alias for backwards compatibility
export type CardTray = CardDrawTray;

// Discriminated union of all tray types
export interface CardStorageTray extends BaseTray {
  type: 'cardStorage';
  params: CardStorageParams;
}
export function isCardStorageTray(tray: Tray): tray is CardStorageTray {
  return tray.type === 'cardStorage';
}
export interface DiceTray extends BaseTray {
  type: 'dice';
  params: import('$lib/models/diceTray').DiceTrayParams;
}
export type Tray =
  | DiceTray
  | CounterTray
  | CardDrawTray
  | CardDividerTray
  | CupTray
  | CardWellTray
  | MiniatureRackTray
  | TileTray
  | CardStorageTray;

// Type guards for tray types
export function isCounterTray(tray: Tray): tray is CounterTray {
  return tray.type === 'counter';
}

export function isCardDrawTray(tray: Tray): tray is CardDrawTray {
  return tray.type === 'cardDraw';
}

export function isCardDividerTray(tray: Tray): tray is CardDividerTray {
  return tray.type === 'cardDivider';
}

export function isCupTray(tray: Tray): tray is CupTray {
  return tray.type === 'cup';
}

export function isCardWellTray(tray: Tray): tray is CardWellTray {
  return tray.type === 'cardWell';
}

export function isMiniatureRackTray(tray: Tray): tray is MiniatureRackTray {
  return tray.type === 'miniatureRack';
}

export function isTileTray(tray: Tray): tray is TileTray {
  return tray.type === 'tile';
}

// Legacy alias - also matches old 'card' type for migration
export function isCardTray(tray: Tray): tray is CardDrawTray {
  return tray.type === 'cardDraw' || (tray as { type: string }).type === 'card';
}

export interface LidParams {
  thickness: number;
  railHeight: number;
  railWidth: number;
  railInset: number; // Channel width (outer wall to inner rail)
  ledgeHeight: number; // Height of outer wall before step-in
  fingerNotchRadius: number;
  fingerNotchDepth: number;
  // Snap-lock parameters
  snapEnabled: boolean; // Enable snap-lock mechanism
  snapBumpHeight: number; // How far bump protrudes (0.4-0.5mm typical)
  snapBumpWidth: number; // Width of bump along wall (3-5mm typical)
  railEngagement: number; // Fraction of lip height used for rail (0.0-1.0, default 0.5)
  // Ramp lock parameters (replaces cylindrical snap bump when enabled)
  rampLockEnabled: boolean; // Use ramp lock instead of cylindrical snap bump
  rampHeight: number; // Peak height in mm (default: 0.5)
  rampLengthIn: number; // Entry slope length in mm (default: 4, longer = easier slide-in)
  rampLengthOut: number; // Exit slope length in mm (default: 1.5, shorter = harder to remove)
  // Text embossing
  showName: boolean; // Emboss box name on lid top (default true)
  textMode?: 'emboss' | 'inlay'; // Name treatment on lid top (default: emboss)
  // Honeycomb infill pattern (reduces filament, maintains structure)
  honeycombEnabled?: boolean; // Enable honeycomb pattern on lid top (default: false)
  honeycombHexSize?: number; // Hexagon circumradius in mm (default: 5)
  honeycombWallThickness?: number; // Wall thickness between hexagons (default: 1.2)
  honeycombBorderOffset?: number; // Solid border width from edges (default: 3)
}

// Manual tray placement for layout editor (within a box)
export interface ManualTrayPlacement {
  trayId: string;
  x: number; // Position in box interior (mm)
  y: number;
  rotation: 0 | 90 | 180 | 270; // Rotation in degrees
}

// Manual box placement for layer layout editor
export interface ManualBoxPlacement {
  boxId: string;
  x: number; // Position in layer (mm)
  y: number;
  rotation: 0 | 90 | 180 | 270; // Rotation in degrees
}

// Manual loose tray placement for layer layout editor
export interface ManualLooseTrayPlacement {
  trayId: string;
  x: number; // Position in layer (mm)
  y: number;
  rotation: 0 | 90 | 180 | 270; // Rotation in degrees
}

// Manual board placement for layer layout editor
export interface ManualBoardPlacement {
  boardId: string;
  x: number; // Position in layer (mm)
  y: number;
  rotation: 0 | 90 | 180 | 270; // Rotation in degrees
}

// Layer containing boxes and/or loose trays
export interface Layer {
  id: string;
  name: string;
  boxes: Box[];
  layeredBoxes: LayeredBox[];
  looseTrays: Tray[];
  boards: Board[];
  manualLayout?: {
    boxes: ManualBoxPlacement[];
    looseTrays: ManualLooseTrayPlacement[];
    boards?: ManualBoardPlacement[];
  };
}

export interface Box {
  id: string;
  name: string;
  trays: Tray[];
  tolerance: number;
  wallThickness: number;
  floorThickness: number;
  lidParams: LidParams;
  // Custom exterior dimensions (undefined = auto-size)
  customWidth?: number; // Exterior X dimension
  customDepth?: number; // Exterior Y dimension
  customBoxHeight?: number; // Exterior Z dimension (box only, excludes lid; UI shows total height)
  autoHeight?: boolean; // Whether the box should grow to match its layer height (default: true)
  // Gap-filling behavior
  fillSolidEmpty?: boolean; // true = solid fill (default), false = walls only
  // Manual layout (when set, overrides auto-arrangement)
  manualLayout?: ManualTrayPlacement[];
  // Honeycomb pattern on box bottom (reduces filament)
  bottomHoneycombEnabled?: boolean;
}

// Project-level global settings (used as defaults and shown even without counter trays)
export interface GlobalSettings {
  /** Optional printer limits; absent in historical insert projects. */
  printerBedWidth?: number | null;
  printerBedDepth?: number | null;
  printerBedMargin?: number;
  gameContainerWidth: number;
  gameContainerDepth: number;
  gameContainerHeight: number | null;
}

export type ProjectType = 'insert' | 'shelf-storage' | 'kallax-custom' | 'game-mat-tube';
export interface ShelfProjectOptions { depth: number; labelWindow: boolean; openShellBack?: boolean; drawerColor?: string; handleColor?: string; shellColor?: string; trimColor?: string; jointStyle?: 'lap-keys' | 'seated-keys' | 'divider-dovetail'; }

export interface Project {
  customDesigner?: import('$lib/models/kallaxCustomDesigner').KallaxCustomDesigner;
  shelfOptions?: ShelfProjectOptions;
  shelfPrintVolume?: ShelfPrintVolume;
  shelfExportProcess?: 'standard' | 'draft';
  shelfModules?: import('$lib/models/shelfStorage').ShelfModule[];
  selectedShelfModuleId?: string | null;
  // Missing in older files: interpreted as an insert project.
  projectType?: ProjectType;
  gameMatTube?: import('$lib/models/gameMatTube').GameMatTube;
  cardSleeveThicknesses?: CardSleeveThicknesses;
  diceSizes?: DiceSize[];
  inventory?: InventoryGroup[];
  inventoryCardDefaults?: { cardSizeId: string; sleeve: CardSleeve; thickness?: number };
  schemaVersion: number;
  appVersion: string;
  version?: number; // Legacy Counter Slayer format marker (2 = layers format)
  name: string;
  layers: Layer[];
  counterShapes: CounterShape[];
  cardSizes: CardSize[];
  defaultCardSizeId?: string;
  selectedLayerId: string | null;
  selectedBoxId: string | null;
  selectedLayeredBoxId?: string | null;
  selectedLayeredBoxLayerId?: string | null;
  selectedLayeredBoxSectionId?: string | null;
  selectedTrayId: string | null;
  selectedBoardId?: string | null;
  globalSettings?: GlobalSettings;
}

export type InventoryKind = 'cards' | 'tokens' | 'tiles' | 'dice' | 'boards' | 'miniatures' | 'other';
export type CardSleeve = 'none' | 'normal' | 'premium' | 'manual';
export type DiceKind = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20';
export interface DiceSize {
  id: string;
  name: string;
  kind: DiceKind;
  size: number;
}
export interface InventoryGroup {
  id: string;
  name: string;
  kind: InventoryKind;
  quantity: number;
  revision: number;
  cardSizeId?: string;
  sleeve?: CardSleeve;
  shapeId?: string;
  baseShape?: CounterBaseShape;
  cornerRadius?: number;
  pointyTop?: boolean;
  diceKind?: DiceKind;
  projectDiceSizeId?: string;
  width?: number;
  depth?: number;
  thickness?: number;
  height?: number;
  baseDiameter?: number;
  baseThickness?: number;
}
export interface InventoryAssignment {
  loading?: 'top' | 'edge';
  edgeOrientation?: 'lengthwise' | 'crosswise';
  groupId: string;
  quantity: number;
  revision: number;
}

// Legacy project format (pre-layers)
export interface LegacyProject {
  version?: number;
  schemaVersion?: number;
  appVersion?: string;
  name?: string;
  boxes: Box[];
  counterShapes: CounterShape[];
  cardSizes: CardSize[];
  selectedBoxId: string | null;
  selectedTrayId: string | null;
  globalSettings?: GlobalSettings;
}

// Check if a tray is a loose tray (not in a box)
export function isLooseTray(project: Project, trayId: string): boolean {
  for (const layer of project.layers) {
    if (layer.looseTrays.some((t) => t.id === trayId)) {
      return true;
    }
  }
  return false;
}

// Find where a tray is located (layer + box or loose)
export function findTrayLocation(project: Project, trayId: string): { layerId: string; boxId: string | null } | null {
  for (const layer of project.layers) {
    // Check loose trays first
    if (layer.looseTrays.some((t) => t.id === trayId)) {
      return { layerId: layer.id, boxId: null };
    }
    // Check boxes
    for (const box of layer.boxes) {
      if (box.trays.some((t) => t.id === trayId)) {
        return { layerId: layer.id, boxId: box.id };
      }
    }
  }
  return null;
}

// Check if project is in legacy format (has boxes[] but no layers[])
export function isLegacyProject(data: unknown): data is LegacyProject {
  const obj = data as Record<string, unknown>;
  return Array.isArray(obj.boxes) && !Array.isArray(obj.layers);
}
