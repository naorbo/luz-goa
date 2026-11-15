import React, { useMemo } from 'react';
import { Calendar, Clock, Plus, Trash2, Sparkles, ShieldCheck } from 'lucide-react';
import { AvailabilityConfig, AvailabilityWindow, Language } from '../types/luz';
import { generateSlotsForWindow } from '../utils/availabilityEngine';

interface AvailabilityConfiguratorProps {
  lang: Language;
  availableDays: number[];
  availability: AvailabilityConfig;
  onChange: (nextDays: number[], nextAvailability: AvailabilityConfig, nextLegacySlots: string[]) => void;
  titleHe?: string;
  titleEn?: string;
  hideToggle?: boolean;
}

const DAY_LABELS_HE = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const DAY_LABELS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];
const BUFFER_OPTIONS = [0, 10, 15, 30];
const HORIZON_OPTIONS = [7, 14, 21, 30];

export const AvailabilityConfigurator: React.FC<AvailabilityConfiguratorProps> = ({
  lang,
  availableDays,
  availability,
  onChange,
  titleHe = 'הגדרות זמינות ותיאום עצמאי (בסגנון Calendly)',
  titleEn = 'Self-Booking Availability (Calendly Mode)',
  hideToggle = false,
}) => {
  const isHe = lang === 'he';

  const windows: AvailabilityWindow[] =
    availability.defaultWindows && availability.defaultWindows.length > 0
      ? availability.defaultWindows
      : [{ start: '09:00', end: '13:00' }];

  const computeLegacySlots = (wins: AvailabilityWindow[], cfg: AvailabilityConfig): string[] => {
    const all = wins.flatMap((w) =>
      generateSlotsForWindow(w.start, w.end, cfg.slotDurationMinutes || 60, cfg.bufferMinutes || 0)
    );
    return Array.from(new Set(all)).sort();
  };

  const emit = (nextDays: number[], nextCfg: AvailabilityConfig) => {
    const wins =
      nextCfg.defaultWindows && nextCfg.defaultWindows.length > 0
        ? nextCfg.defaultWindows
        : windows;
    const normalizedCfg: AvailabilityConfig = {
      ...nextCfg,
      defaultWindows: wins,
    };
    onChange(nextDays, normalizedCfg, computeLegacySlots(wins, normalizedCfg));
  };

  const toggleDay = (dayIdx: number) => {
    const exists = availableDays.includes(dayIdx);
    const nextDays = exists
      ? availableDays.filter((d) => d !== dayIdx)
      : [...availableDays, dayIdx].sort((a, b) => a - b);
    emit(nextDays, availability);
  };

  const updateWindow = (idx: number, field: 'start' | 'end', val: string) => {
    const nextWins = windows.map((w, i) => (i === idx ? { ...w, [field]: val } : w));
    emit(availableDays, { ...availability, defaultWindows: nextWins });
  };

  const addWindow = () => {
    const nextWins = [...windows, { start: '15:00', end: '18:00' }];
    emit(availableDays, { ...availability, defaultWindows: nextWins });
  };

  const removeWindow = (idx: number) => {
    if (windows.length <= 1) return;
    const nextWins = windows.filter((_, i) => i !== idx);
    emit(availableDays, { ...availability, defaultWindows: nextWins });
  };

  const applyPreset = (preset: 'morning' | 'split' | 'full') => {
    const presetWins: Record<typeof preset, AvailabilityWindow[]> = {
      morning: [{ start: '09:00', end: '13:00' }],
      split: [
        { start: '09:00', end: '12:30' },
        { start: '15:30', end: '19:00' },
      ],
      full: [{ start: '09:00', end: '17:00' }],
    };
    emit(availableDays, {
      ...availability,
      enabled: true,
      defaultWindows: presetWins[preset],
    });
  };

  const [newBlockedDate, setNewBlockedDate] = React.useState('');
  const blockedDates = availability.blockedDates || [];

  const addBlockedDate = () => {
    if (!newBlockedDate || blockedDates.includes(newBlockedDate)) return;
    emit(availableDays, {
      ...availability,
      blockedDates: [...blockedDates, newBlockedDate].sort(),
    });
    setNewBlockedDate('');
  };

  const removeBlockedDate = (d: string) => {
    emit(availableDays, {
      ...availability,
      blockedDates: blockedDates.filter((x) => x !== d),
    });
  };

  const previewSlots = useMemo(
    () => computeLegacySlots(windows, availability),
    [windows, availability.slotDurationMinutes, availability.bufferMinutes]
  );

  return (
    <div className="rounded-2xl border border-canopy-700/20 bg-white p-4 space-y-4 shadow-2xs">
      {/* Header + Master Toggle */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-canopy-950">
              {isHe ? titleHe : titleEn}
            </h4>
            <p className="text-[11px] text-muted">
              {isHe
                ? 'משתמשים יראו חלונות פנויים בזמן אמת וישבצו את עצמם אוטומטית'
                : 'Visitors see real-time openings and book themselves automatically'}
            </p>
          </div>
        </div>

        {!hideToggle && (
          <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={availability.enabled}
              onChange={(e) =>
                emit(availableDays, { ...availability, enabled: e.target.checked })
              }
              className="w-4 h-4 accent-accent rounded"
            />
            <span className="text-xs font-bold text-canopy-900">
              {availability.enabled
                ? isHe
                  ? 'פעיל'
                  : 'Enabled'
                : isHe
                ? 'כבוי'
                : 'Off'}
            </span>
          </label>
        )}
      </div>

      {(availability.enabled || hideToggle) && (
        <div className="space-y-4 pt-2 border-t border-sand-200">
          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-muted me-1">
              {isHe ? 'תבנית מהירה:' : 'Quick Preset:'}
            </span>
            <button
              type="button"
              onClick={() => applyPreset('morning')}
              className="px-2.5 py-1 rounded-lg bg-sand-100 hover:bg-sand-200 text-canopy-900 text-[11px] font-semibold transition-colors"
            >
              {isHe ? 'בוקר (09:00–13:00)' : 'Morning (09–13)'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('split')}
              className="px-2.5 py-1 rounded-lg bg-sand-100 hover:bg-sand-200 text-canopy-900 text-[11px] font-semibold transition-colors"
            >
              {isHe ? 'בוקר + אחה״צ' : 'Split Day'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('full')}
              className="px-2.5 py-1 rounded-lg bg-sand-100 hover:bg-sand-200 text-canopy-900 text-[11px] font-semibold transition-colors"
            >
              {isHe ? 'יום רצוף (09:00–17:00)' : 'Full Day (09–17)'}
            </button>
          </div>

          {/* Active Days of Week */}
          <div>
            <label className="block text-xs font-semibold text-canopy-900 mb-1.5">
              {isHe ? 'ימי פעילות קבועים בשבוע:' : 'Active Weekly Days:'}
            </label>
            <div className="grid grid-cols-7 gap-1.5">
              {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                const active = availableDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      active
                        ? 'bg-canopy-800 text-sand-50 border-canopy-800 shadow-2xs'
                        : 'bg-sand-50 text-canopy-700 border-sand-300 hover:border-canopy-700'
                    }`}
                  >
                    {isHe ? DAY_LABELS_HE[d] : DAY_LABELS_EN[d]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Session Duration + Buffer + Horizon */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-canopy-800 mb-1">
                {isHe ? 'משך סשן / מפגש' : 'Session Duration'}
              </label>
              <select
                value={availability.slotDurationMinutes || 60}
                onChange={(e) =>
                  emit(availableDays, {
                    ...availability,
                    slotDurationMinutes: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-sand-300 bg-sand-50 px-2.5 py-2 text-xs font-semibold text-canopy-950"
              >
                {DURATION_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m} {isHe ? 'דקות' : 'min'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-canopy-800 mb-1">
                {isHe ? 'מרווח התארגנות בין תורים' : 'Buffer Between Slots'}
              </label>
              <select
                value={availability.bufferMinutes ?? 0}
                onChange={(e) =>
                  emit(availableDays, {
                    ...availability,
                    bufferMinutes: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-sand-300 bg-sand-50 px-2.5 py-2 text-xs font-semibold text-canopy-950"
              >
                {BUFFER_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b === 0
                      ? isHe
                        ? 'ללא הפסקה'
                        : 'No buffer'
                      : `${b} ${isHe ? 'דק׳ הפסקה' : 'min buffer'}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-canopy-800 mb-1">
                {isHe ? 'טווח זמינות קדימה' : 'Booking Window'}
              </label>
              <select
                value={availability.bookingHorizonDays ?? 14}
                onChange={(e) =>
                  emit(availableDays, {
                    ...availability,
                    bookingHorizonDays: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-sand-300 bg-sand-50 px-2.5 py-2 text-xs font-semibold text-canopy-950"
              >
                {HORIZON_OPTIONS.map((h) => (
                  <option key={h} value={h}>
                    {h} {isHe ? 'ימים קדימה' : 'days ahead'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Availability Windows */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-canopy-900 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-accent" />
                <span>{isHe ? 'חלונות שעות פעילות:' : 'Availability Windows:'}</span>
              </label>
              <button
                type="button"
                onClick={addWindow}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-accent hover:underline"
              >
                <Plus className="w-3 h-3" />
                <span>{isHe ? 'הוסף חלון שעות' : 'Add Window'}</span>
              </button>
            </div>

            <div className="space-y-2">
              {windows.map((win, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="time"
                    value={win.start}
                    onChange={(e) => updateWindow(idx, 'start', e.target.value)}
                    className="rounded-xl border border-sand-300 bg-sand-50 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <span className="text-xs text-muted">–</span>
                  <input
                    type="time"
                    value={win.end}
                    onChange={(e) => updateWindow(idx, 'end', e.target.value)}
                    className="rounded-xl border border-sand-300 bg-sand-50 px-2.5 py-1.5 text-xs font-mono"
                  />
                  {windows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeWindow(idx)}
                      className="p-1.5 rounded-lg text-terracotta-600 hover:bg-terracotta-50 transition-colors"
                      title={isHe ? 'הסר חלון' : 'Remove window'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Blocked Dates */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-canopy-800">
              {isHe ? 'חסימת תאריכים ספציפיים (חופשה / סגור):' : 'Block Specific Dates:'}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={newBlockedDate}
                onChange={(e) => setNewBlockedDate(e.target.value)}
                className="rounded-xl border border-sand-300 bg-sand-50 px-2.5 py-1.5 text-xs font-mono"
              />
              <button
                type="button"
                onClick={addBlockedDate}
                className="px-3 py-1.5 rounded-xl bg-sand-200 hover:bg-sand-300 text-canopy-900 text-xs font-semibold"
              >
                {isHe ? 'חסום תאריך' : 'Block Date'}
              </button>
            </div>
            {blockedDates.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {blockedDates.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-terracotta-500/10 text-terracotta-700 text-[11px] font-mono"
                  >
                    <span>{d}</span>
                    <button type="button" onClick={() => removeBlockedDate(d)} className="hover:text-terracotta-900">
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Live Slot Preview */}
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-emerald-900">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                {isHe
                  ? `תצוגה מקדימה ליום פעיל (${previewSlots.length} משבצות של ${availability.slotDurationMinutes || 60} דק׳):`
                  : `Live Daily Slots Preview (${previewSlots.length} × ${availability.slotDurationMinutes || 60}m):`}
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <ShieldCheck className="w-3 h-3" />
                {isHe ? 'מניעת כפילויות' : 'Auto-Lock'}
              </span>
            </div>
            {previewSlots.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {previewSlots.map((slot) => (
                  <span
                    key={slot}
                    className="px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-950 font-mono text-[11px]"
                  >
                    {slot}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-terracotta-600">
                {isHe
                  ? 'חלון הזמן קצר מדי למשך הסשן שהוגדר.'
                  : 'Time window is shorter than session duration.'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
