import { AvailabilityConfig, AvailabilityWindow, CommunityBusiness, LuzEntity } from '../types/luz';

export interface GeneratedSlot {
  time: string; // "HH:mm"
  endTime: string; // "HH:mm"
  available: boolean;
  isBooked: boolean;
  isPast: boolean;
}

export interface AvailabilityDayColumn {
  date: string; // YYYY-MM-DD
  dayOfWeek: number; // 0..6
  labelHe: string;
  labelEn: string;
  shortDateLabel: string; // "15/11"
  isToday: boolean;
  slots: GeneratedSlot[];
  openCount: number;
}

const HEBREW_DAY_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const ENGLISH_DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ENGLISH_MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function timeToMinutes(hhmm: string): number {
  const parts = String(hhmm || '').split(':');
  const h = parseInt(parts[0] || '0', 10);
  const m = parseInt(parts[1] || '0', 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getTodayIstDateStr(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function getNowIstMinutes(now = new Date()): number {
  const hm = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return timeToMinutes(hm);
}

function addDaysToIsoDate(isoDate: string, offsetDays: number): string {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const utcDate = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return utcDate.toISOString().slice(0, 10);
}

function getDayOfWeekFromIsoDate(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function formatIsoDateLabels(isoDate: string, todayIso: string): {
  labelHe: string;
  labelEn: string;
  shortDateLabel: string;
  dayOfWeek: number;
  isToday: boolean;
} {
  const dow = getDayOfWeekFromIsoDate(isoDate);
  const [, mStr, dStr] = isoDate.split('-');
  const monthIdx = Math.max(0, Math.min(11, parseInt(mStr, 10) - 1));
  const dayNum = parseInt(dStr, 10);
  const shortDateLabel = `${dayNum}/${parseInt(mStr, 10)}`;
  const isToday = isoDate === todayIso;
  const tomorrowIso = addDaysToIsoDate(todayIso, 1);

  const labelHe = isToday
    ? `היום ${shortDateLabel}`
    : isoDate === tomorrowIso
    ? `מחר ${shortDateLabel}`
    : `${HEBREW_DAY_SHORT[dow]} ${shortDateLabel}`;

  const labelEn = isToday
    ? `Today`
    : isoDate === tomorrowIso
    ? `Tomorrow`
    : `${ENGLISH_DAY_SHORT[dow]} ${ENGLISH_MONTH_SHORT[monthIdx]} ${dayNum}`;

  return { labelHe, labelEn, shortDateLabel, dayOfWeek: dow, isToday };
}

/**
 * Generates clean HH:mm slot start times inside a single availability window [start..end].
 */
export function generateSlotsForWindow(
  startHHmm: string,
  endHHmm: string,
  durationMinutes: number,
  bufferMinutes = 0
): string[] {
  const startMin = timeToMinutes(startHHmm);
  const endMin = timeToMinutes(endHHmm);
  const duration = Math.max(15, Math.min(480, durationMinutes || 60));
  const step = duration + Math.max(0, Math.min(120, bufferMinutes || 0));

  if (startMin < 0 || endMin <= startMin) return [];

  const result: string[] = [];
  for (let cursor = startMin; cursor + duration <= endMin; cursor += step) {
    result.push(minutesToTime(cursor));
  }
  return result;
}

/**
 * Resolves effective AvailabilityConfig from a Business or Entity,
 * seamlessly converting legacy availableDays + timeSlots if explicit config isn't set.
 */
export function resolveAvailabilityConfig(
  source: Partial<Pick<CommunityBusiness, 'availableDays' | 'timeSlots' | 'availability'>> &
    Partial<Pick<LuzEntity, 'slotDurationMinutes' | 'date' | 'startTime' | 'endTime'>> & {
      type?: string;
    }
): AvailabilityConfig {
  if (source.availability) {
    return {
      ...source.availability,
      slotDurationMinutes: source.availability.slotDurationMinutes || source.slotDurationMinutes || 60,
      bufferMinutes: source.availability.bufferMinutes ?? 0,
      bookingHorizonDays: source.availability.bookingHorizonDays ?? 14,
      minNoticeHours: source.availability.minNoticeHours ?? 1,
      blockedDates: source.availability.blockedDates || [],
    };
  }

  const slots = source.timeSlots || [];
  let defaultWindows: AvailabilityWindow[] | undefined;

  // If it's a single-day event with startTime/endTime and no manual timeSlots, infer window
  if (slots.length === 0 && source.startTime && source.endTime) {
    defaultWindows = [{ start: source.startTime, end: source.endTime }];
  }

  return {
    enabled: Boolean(
      (source.availableDays && source.availableDays.length > 0 && slots.length > 0) ||
        source.type === 'service'
    ),
    slotDurationMinutes: source.slotDurationMinutes || 60,
    bufferMinutes: 0,
    bookingHorizonDays: 14,
    minNoticeHours: 1,
    defaultWindows,
    blockedDates: [],
    bookingMode: 'instant',
  };
}

/**
 * Checks whether an entity or business supports interactive Calendly-style slot self-booking.
 */
export function hasSelfBookingAvailability(
  source: Partial<Pick<CommunityBusiness, 'availableDays' | 'timeSlots' | 'availability' | 'category'>> &
    Partial<Pick<LuzEntity, 'type'>>
): boolean {
  // Restaurants, food delivery, and local taxis/rickshaws do not use Calendly time-slot calendars
  if (source.category === 'food_culinary' || source.category === 'transport_local') {
    return false;
  }
  if (source.availability?.enabled) return true;
  if (source.type === 'service') return true;
  if (Array.isArray(source.timeSlots) && source.timeSlots.length > 0) return true;
  return false;
}

/**
 * Generates upcoming bookable days and real-time slot availability.
 */
export function getUpcomingAvailabilityDays(
  source: {
    availableDays?: number[];
    timeSlots?: string[];
    bookedSlots?: Record<string, string[]>;
    availability?: AvailabilityConfig;
    date?: string;
    startTime?: string;
    endTime?: string;
    type?: string;
    slotDurationMinutes?: number;
  },
  options?: {
    durationOverrideMinutes?: number;
    horizonDaysOverride?: number;
    fixedDate?: string;
    now?: Date;
  }
): AvailabilityDayColumn[] {
  const now = options?.now || new Date();
  const todayIso = getTodayIstDateStr(now);
  const nowMin = getNowIstMinutes(now);

  const cfg = resolveAvailabilityConfig(source);
  const duration = options?.durationOverrideMinutes || cfg.slotDurationMinutes || 60;
  const buffer = cfg.bufferMinutes ?? 0;
  const minNoticeMin = (cfg.minNoticeHours ?? 1) * 60;
  const horizon = Math.max(1, Math.min(45, options?.horizonDaysOverride || cfg.bookingHorizonDays || 14));
  const blockedSet = new Set(cfg.blockedDates || []);
  const bookedMap = source.bookedSlots || {};
  const activeDays =
    source.availableDays && source.availableDays.length > 0
      ? new Set(source.availableDays)
      : new Set([0, 1, 2, 3, 4, 5, 6]);

  // If this is a specific dated event (or fixedDate override), only generate slots for that date
  const targetFixedDate = options?.fixedDate || (source.type === 'event' ? source.date : undefined);
  const candidateDates: string[] = [];
  if (targetFixedDate && targetFixedDate >= todayIso) {
    candidateDates.push(targetFixedDate);
  } else {
    for (let offset = 0; offset < horizon; offset++) {
      candidateDates.push(addDaysToIsoDate(todayIso, offset));
    }
  }

  const columns: AvailabilityDayColumn[] = [];

  for (const isoDate of candidateDates) {
    if (blockedSet.has(isoDate)) continue;

    const meta = formatIsoDateLabels(isoDate, todayIso);
    const hasCustomWeekdayWindows = Boolean(cfg.weeklyWindows && cfg.weeklyWindows[meta.dayOfWeek]);

    // Check if weekday is enabled (unless single specific event date)
    if (!targetFixedDate) {
      if (hasCustomWeekdayWindows) {
        if ((cfg.weeklyWindows![meta.dayOfWeek] || []).length === 0) continue;
      } else if (!activeDays.has(meta.dayOfWeek)) {
        continue;
      }
    }

    // Resolve time start strings for this day
    let rawTimes: string[] = [];
    const weekdayWindows = cfg.weeklyWindows?.[meta.dayOfWeek];
    if (weekdayWindows && weekdayWindows.length > 0) {
      rawTimes = weekdayWindows.flatMap((w) =>
        generateSlotsForWindow(w.start, w.end, duration, buffer)
      );
    } else if (cfg.defaultWindows && cfg.defaultWindows.length > 0) {
      rawTimes = cfg.defaultWindows.flatMap((w) =>
        generateSlotsForWindow(w.start, w.end, duration, buffer)
      );
    } else if (source.timeSlots && source.timeSlots.length > 0) {
      rawTimes = [...source.timeSlots];
    }

    // Deduplicate and sort chronologically
    const uniqueTimes = Array.from(new Set(rawTimes)).sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
    if (uniqueTimes.length === 0) continue;

    const dayBooked = bookedMap[isoDate] || [];
    const slots: GeneratedSlot[] = uniqueTimes.map((t) => {
      const startM = timeToMinutes(t);
      const isPast = meta.isToday && startM <= nowMin + minNoticeMin;
      const isBooked = dayBooked.includes(t);
      return {
        time: t,
        endTime: minutesToTime(startM + duration),
        isBooked,
        isPast,
        available: !isBooked && !isPast,
      };
    });

    const openCount = slots.filter((s) => s.available).length;
    columns.push({
      date: isoDate,
      dayOfWeek: meta.dayOfWeek,
      labelHe: meta.labelHe,
      labelEn: meta.labelEn,
      shortDateLabel: meta.shortDateLabel,
      isToday: meta.isToday,
      slots,
      openCount,
    });
  }

  return columns;
}

/**
 * Finds the next available day + time slot for display on cards / badges.
 */
export function getNextAvailableSlotLabel(
  source: {
    availableDays?: number[];
    timeSlots?: string[];
    bookedSlots?: Record<string, string[]>;
    availability?: AvailabilityConfig;
    date?: string;
    startTime?: string;
    endTime?: string;
    type?: string;
    slotDurationMinutes?: number;
  },
  isHe: boolean
): { label: string; totalOpenSlots: number } | null {
  const days = getUpcomingAvailabilityDays(source, { horizonDaysOverride: 7 });
  const totalOpenSlots = days.reduce((acc, d) => acc + d.openCount, 0);
  for (const day of days) {
    const firstOpen = day.slots.find((s) => s.available);
    if (firstOpen) {
      return {
        label: isHe ? `${day.labelHe} · ${firstOpen.time}` : `${day.labelEn} · ${firstOpen.time}`,
        totalOpenSlots,
      };
    }
  }
  return null;
}
