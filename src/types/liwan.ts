export type StoneFinish = 'jerusalem' | 'galilee' | 'ablaq';
export type ArchStyle = 'pointed' | 'round' | 'triple';
export type RoofStyle = 'flat_dome' | 'marseille_tiles';
export type RoomCount = 2 | 4 | 6;
export type StoriesCount = 1 | 2;

export type PartId =
  | 'foundation'
  | 'floor'
  | 'liwan_core'
  | 'side_rooms'
  | 'vaults'
  | 'roof'
  | 'courtyard';

export type ToggleableElementId =
  | 'roof'
  | 'vaults'
  | 'side_walls'
  | 'facade'
  | 'courtyard_walls'
  | 'vegetation'
  | 'fountain';

export type CameraPreset = 'hero' | 'facade' | 'interior' | 'top';
export type SectionMode = 'none' | 'longitudinal' | 'cross' | 'horizontal';

export interface LiwanConfig {
  roomsCount: RoomCount;
  storiesCount: StoriesCount;
  explode: number; // 0 to 1
  vaultHeight: number; // 3.4 to 5.4 meters
  wallThickness: number; // 0.45 to 0.90 meters
  sunHour: number; // 7 to 19
  stoneFinish: StoneFinish;
  archStyle: ArchStyle;
  roofStyle: RoofStyle;
  hasCourtyard: boolean;
  cutaway: boolean;
  showAirflow: boolean;
  sectionMode: SectionMode;
  sectionPosition: number; // 0 to 1
  hiddenElements: ToggleableElementId[];
}

export const TOGGLEABLE_ELEMENTS: Array<{ id: ToggleableElementId; label: string }> = [
  { id: 'roof', label: 'גג וכיפה' },
  { id: 'vaults', label: 'קמרונות תקרה' },
  { id: 'side_walls', label: 'קירות חדרים' },
  { id: 'facade', label: 'חזית הקשתות' },
  { id: 'courtyard_walls', label: 'גדרות חצר ושער' },
  { id: 'vegetation', label: 'צמחייה ועצים' },
  { id: 'fountain', label: 'מזרקה וחצר' },
];

export const DEFAULT_LIWAN_CONFIG: LiwanConfig = {
  roomsCount: 4,
  storiesCount: 1,
  explode: 0,
  vaultHeight: 4.3,
  wallThickness: 0.7,
  sunHour: 15.5,
  stoneFinish: 'jerusalem',
  archStyle: 'triple',
  roofStyle: 'flat_dome',
  hasCourtyard: true,
  cutaway: false,
  showAirflow: false,
  sectionMode: 'none',
  sectionPosition: 0.5,
  hiddenElements: [],
};

export interface PartInfo {
  id: PartId;
  title: string;
  arabicTerm: string;
  layerOrder: string;
  summary: string;
  materials: string;
  climaticRole: string;
}

const VALID_TOGGLE_IDS = new Set<ToggleableElementId>([
  'roof',
  'vaults',
  'side_walls',
  'facade',
  'courtyard_walls',
  'vegetation',
  'fountain',
]);

export function encodeConfigToUrl(config: LiwanConfig): string {
  const params = new URLSearchParams();
  params.set('rooms', String(config.roomsCount));
  params.set('stories', String(config.storiesCount));
  params.set('explode', config.explode.toFixed(2));
  params.set('height', config.vaultHeight.toFixed(1));
  params.set('wall', config.wallThickness.toFixed(2));
  params.set('sun', config.sunHour.toFixed(1));
  params.set('stone', config.stoneFinish);
  params.set('arch', config.archStyle);
  params.set('roof', config.roofStyle);
  params.set('courtyard', config.hasCourtyard ? '1' : '0');
  params.set('cutaway', config.cutaway ? '1' : '0');
  params.set('air', config.showAirflow ? '1' : '0');
  if (config.sectionMode !== 'none') {
    params.set('sec', config.sectionMode);
    params.set('secPos', config.sectionPosition.toFixed(2));
  }
  if (config.hiddenElements.length > 0) {
    params.set('hide', config.hiddenElements.join(','));
  }
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

export function decodeConfigFromSearch(search: string): LiwanConfig {
  const params = new URLSearchParams(search);
  const roomsRaw = Number(params.get('rooms'));
  const roomsCount: RoomCount = roomsRaw === 2 || roomsRaw === 4 || roomsRaw === 6 ? roomsRaw : DEFAULT_LIWAN_CONFIG.roomsCount;

  const storiesRaw = Number(params.get('stories'));
  const storiesCount: StoriesCount = storiesRaw === 2 ? 2 : 1;

  const explodeRaw = Number(params.get('explode'));
  const explode = Number.isFinite(explodeRaw) ? Math.min(1, Math.max(0, explodeRaw)) : DEFAULT_LIWAN_CONFIG.explode;

  const heightRaw = Number(params.get('height'));
  const vaultHeight = Number.isFinite(heightRaw) ? Math.min(5.4, Math.max(3.4, heightRaw)) : DEFAULT_LIWAN_CONFIG.vaultHeight;

  const wallRaw = Number(params.get('wall'));
  const wallThickness = Number.isFinite(wallRaw) ? Math.min(0.9, Math.max(0.45, wallRaw)) : DEFAULT_LIWAN_CONFIG.wallThickness;

  const sunRaw = Number(params.get('sun'));
  const sunHour = Number.isFinite(sunRaw) ? Math.min(19, Math.max(7, sunRaw)) : DEFAULT_LIWAN_CONFIG.sunHour;

  const stoneParam = params.get('stone');
  const stoneFinish: StoneFinish =
    stoneParam === 'jerusalem' || stoneParam === 'galilee' || stoneParam === 'ablaq'
      ? stoneParam
      : DEFAULT_LIWAN_CONFIG.stoneFinish;

  const archParam = params.get('arch');
  const archStyle: ArchStyle =
    archParam === 'pointed' || archParam === 'round' || archParam === 'triple'
      ? archParam
      : DEFAULT_LIWAN_CONFIG.archStyle;

  const roofParam = params.get('roof');
  const roofStyle: RoofStyle =
    roofParam === 'flat_dome' || roofParam === 'marseille_tiles'
      ? roofParam
      : DEFAULT_LIWAN_CONFIG.roofStyle;

  const courtyardParam = params.get('courtyard');
  const hasCourtyard = courtyardParam === null ? DEFAULT_LIWAN_CONFIG.hasCourtyard : courtyardParam === '1';

  const cutaway = params.get('cutaway') === '1';
  const showAirflow = params.get('air') === '1';

  const secParam = params.get('sec');
  const sectionMode: SectionMode =
    secParam === 'longitudinal' || secParam === 'cross' || secParam === 'horizontal' ? secParam : 'none';

  const secPosRaw = Number(params.get('secPos'));
  const sectionPosition = Number.isFinite(secPosRaw)
    ? Math.min(1, Math.max(0, secPosRaw))
    : DEFAULT_LIWAN_CONFIG.sectionPosition;

  const hideRaw = params.get('hide');
  const hiddenElements: ToggleableElementId[] = hideRaw
    ? hideRaw
        .split(',')
        .map((s) => s.trim() as ToggleableElementId)
        .filter((s) => VALID_TOGGLE_IDS.has(s))
    : [];

  return {
    roomsCount,
    storiesCount,
    explode,
    vaultHeight,
    wallThickness,
    sunHour,
    stoneFinish,
    archStyle,
    roofStyle,
    hasCourtyard,
    cutaway,
    showAirflow,
    sectionMode,
    sectionPosition,
    hiddenElements,
  };
}
