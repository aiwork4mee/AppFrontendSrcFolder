const pad = (value) => String(value).padStart(2, '0');

const isMidnight = (hours, minutes, seconds, milliseconds) =>
  hours === 0 && minutes === 0 && seconds === 0 && milliseconds === 0;

export const toLocalDateString = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const toPickerDateString = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';

  const localMidnight = isMidnight(
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds(),
  );
  const utcMidnight = isMidnight(
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
    date.getUTCMilliseconds(),
  );

  if (!localMidnight && utcMidnight) {
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }

  return toLocalDateString(date);
};

export const parseLocalDateString = (dateString, options = {}) => {
  if (!dateString || typeof dateString !== 'string') return null;

  const match = dateString.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    const parsed = new Date(dateString);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number.isFinite(options.hour) ? options.hour : 12;
  const parsed = new Date(year, month - 1, day, hour, 0, 0, 0);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const formatDisplayDate = (dateString, locale) => {
  const date = parseLocalDateString(dateString);
  if (!date) return '';

  const year = date.getFullYear();
  const shortMonth = date.toLocaleString(locale || 'default', { month: 'short' });
  const day = String(date.getDate());
  const normalizedFormat = String(locale || '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');

  if (normalizedFormat === 'MMDDYYYY') {
    return `${shortMonth} ${day} ${year}`;
  }
  if (normalizedFormat === 'DDMMYYYY') {
    return `${day} ${shortMonth} ${year}`;
  }
  if (normalizedFormat === 'YYYYMMDD') {
    return `${year} ${shortMonth} ${day}`;
  }
  if (normalizedFormat === 'MMMDDYYYY') {
    return `${shortMonth} ${day} ${year}`;
  }
  if (normalizedFormat === 'DDMMMYYYY') {
    return `${day} ${shortMonth} ${year}`;
  }
  if (normalizedFormat === 'YYYYMMMDD') {
    return `${year} ${shortMonth} ${day}`;
  }

  return `${year} ${shortMonth} ${day}`;
};
