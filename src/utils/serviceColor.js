const DEFAULT_SERVICE_COLOR = '#17A2C4';
const LEGACY_BLANK_SERVICE_COLOR = '#638EDE';

const COLOR_KEYS = [
  'serviceColor',
  'ServiceColor',
  'serviceColour',
  'ServiceColour',
  'color',
  'Color',
  'colour',
  'Colour',
  'colorCode',
  'ColorCode',
  'colourCode',
  'ColourCode',
];

const normalizeHexColor = (value) => {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (!raw) return null;

  const withHash = raw.startsWith('#') ? raw : `#${raw}`;
  const match = withHash.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/);
  const isHex = !!match;
  if (!isHex) return null;

  const hex = match[1];
  if (hex.length === 3) {
    return `#${hex.split('').map((c) => c + c).join('')}`.toUpperCase();
  }
  if (hex.length === 8) {
    return `#${hex.slice(0, 6)}`.toUpperCase();
  }
  return `#${hex}`.toUpperCase();
};

const pickColorFromObject = (obj) => {
  if (!obj || typeof obj !== 'object') return { status: 'missing' };
  for (const key of COLOR_KEYS) {
    if (!(key in obj)) continue;
    const value = obj[key];
    if (value === null || value === undefined) return { status: 'blank' };
    if (typeof value === 'string' && value.trim() === '') return { status: 'blank' };
    const normalized = normalizeHexColor(value);
    if (normalized) return { status: 'valid', color: normalized };
  }
  return { status: 'missing' };
};

const hexToRgb = (value) => {
  const normalized = normalizeHexColor(value);
  if (!normalized) return null;

  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
};

const toLinearChannel = (channel) => {
  const scaled = channel / 255;
  if (scaled <= 0.03928) return scaled / 12.92;
  return ((scaled + 0.055) / 1.055) ** 2.4;
};

const getRelativeLuminance = (value) => {
  const rgb = hexToRgb(value);
  if (!rgb) return null;

  const r = toLinearChannel(rgb.r);
  const g = toLinearChannel(rgb.g);
  const b = toLinearChannel(rgb.b);

  return (0.2126 * r) + (0.7152 * g) + (0.0722 * b);
};

const getContrastRatio = (foreground, background) => {
  const foregroundLuminance = getRelativeLuminance(foreground);
  const backgroundLuminance = getRelativeLuminance(background);
  if (foregroundLuminance == null || backgroundLuminance == null) return null;

  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
};

export const resolveServiceColor = (serviceLike, fallback = DEFAULT_SERVICE_COLOR) => {
  const targetObjects = [
    serviceLike,
    serviceLike?.service,
    serviceLike?.Service,
  ];

  let sawBlank = false;

  for (const target of targetObjects) {
    const resolved = pickColorFromObject(target);
    if (resolved.status === 'valid') return resolved.color;
    if (resolved.status === 'blank') sawBlank = true;
  }

  if (sawBlank) return LEGACY_BLANK_SERVICE_COLOR;

  const fallbackColor = normalizeHexColor(fallback);
  return fallbackColor || DEFAULT_SERVICE_COLOR;
};

export const resolveReadableTextColor = (
  backgroundColor,
  lightColor = '#FFFFFF',
  darkColor = '#000000'
) => {
  const normalizedBackground = normalizeHexColor(backgroundColor);
  if (!normalizedBackground) return darkColor;

  const light = normalizeHexColor(lightColor) || '#FFFFFF';
  const dark = normalizeHexColor(darkColor) || '#000000';
  const lightContrast = getContrastRatio(light, normalizedBackground);
  const darkContrast = getContrastRatio(dark, normalizedBackground);

  if (lightContrast == null) return dark;
  if (darkContrast == null) return light;

  return lightContrast >= darkContrast ? light : dark;
};

export default resolveServiceColor;
