import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Check, Clock, Moon } from 'lucide-react';
import type {
  ActivityFormInput,
  ActivityRecord,
  ActivityStatus,
  CategoryDefinition,
} from '../types';
import { DIGITAL_APPS, DIGITAL_CATEGORY_ID } from '../config/categories';
import {
  calculateIntervalDuration,
  detectActivityOverlaps,
  formatDuration,
  formatTime12h,
  getBrowserTimezone,
  getSuggestedNextTimeSlot,
  getTodayDateString,
  minutesToTimeString,
  timeStringToMinutes,
} from '../utils/timeUtils';
import { LIMITS, validateActivityForm } from '../utils/validation';
import { CategoryIcon } from './CategoryIcon';

interface ActivityFormProps {
  categories: CategoryDefinition[];
  existingActivities: ActivityRecord[];
  initialActivity?: ActivityRecord | null;
  defaultDate?: string;
  onSubmit: (input: ActivityFormInput) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
}

const STATUS_OPTIONS: ActivityStatus[] = ['Completed', 'Planned', 'Skipped'];

export function ActivityForm({
  categories,
  existingActivities,
  initialActivity,
  defaultDate,
  onSubmit,
  onCancel,
  submitLabel,
}: ActivityFormProps) {
  const tz = getBrowserTimezone();
  const initialDate = initialActivity?.activityDate || defaultDate || getTodayDateString(tz);
  const suggestedSlot = useMemo(() => getSuggestedNextTimeSlot(initialDate, tz), [initialDate, tz]);

  const [title, setTitle] = useState(initialActivity?.title || '');
  const [categoryId, setCategoryId] = useState(
    initialActivity?.categoryId || categories[0]?.id || 'personal-routine',
  );
  const [subcategoryName, setSubcategoryName] = useState(initialActivity?.subcategoryName || '');
  const [appName, setAppName] = useState(initialActivity?.appName || '');
  const [activityDate, setActivityDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(initialActivity?.startTime || suggestedSlot.startTime);
  const [endTime, setEndTime] = useState(initialActivity?.endTime || suggestedSlot.endTime);
  const [status, setStatus] = useState<ActivityStatus>(initialActivity?.status || 'Completed');
  const [notes, setNotes] = useState(initialActivity?.notes || '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [allowOverlapConfirmed, setAllowOverlapConfirmed] = useState(false);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) || categories[0],
    [categories, categoryId],
  );

  const { durationMinutes, crossesMidnight } = useMemo(
    () => calculateIntervalDuration(startTime, endTime),
    [startTime, endTime],
  );

  const conflicts = useMemo(() => {
    if (durationMinutes <= 0 || status === 'Skipped') return [];
    return detectActivityOverlaps(
      {
        id: initialActivity?.id,
        activityDate,
        startTime,
        endTime,
        crossesMidnight,
      },
      existingActivities,
    );
  }, [activityDate, crossesMidnight, durationMinutes, endTime, existingActivities, initialActivity?.id, startTime, status]);

  const handleCategoryChange = (nextId: string) => {
    setCategoryId(nextId);
    setSubcategoryName('');
    if (nextId !== DIGITAL_CATEGORY_ID) setAppName('');
    setAllowOverlapConfirmed(false);
  };

  const handleAdjustToAfterConflict = (conflict: ActivityRecord) => {
    const cEnd = timeStringToMinutes(conflict.endTime);
    if (cEnd < 0) return;
    const nextStart = minutesToTimeString(cEnd);
    const keepDuration = Math.max(15, Math.min(durationMinutes || 60, 720));
    const nextEnd = minutesToTimeString(cEnd + keepDuration);
    setStartTime(nextStart);
    setEndTime(nextEnd);
    setAllowOverlapConfirmed(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);

    const payload: ActivityFormInput = {
      id: initialActivity?.id,
      title: title.trim(),
      categoryId: selectedCategory?.id || categoryId,
      categoryName: selectedCategory?.name || 'Other Activities',
      subcategoryId: subcategoryName
        ? subcategoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)
        : '',
      subcategoryName: subcategoryName.trim(),
      appName: categoryId === DIGITAL_CATEGORY_ID ? appName.trim() : '',
      activityDate,
      startTime,
      endTime,
      status,
      notes: notes.trim(),
      timezone: initialActivity?.timezone || tz,
    };

    const validation = validateActivityForm(payload);
    setErrors(validation.errors);
    if (!validation.valid) return;

    if (conflicts.length > 0 && !allowOverlapConfirmed) {
      setSubmitError(
        'This time overlaps an existing record. Adjust the time or confirm to save anyway.',
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save activity right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {/* Activity Name */}
      <div>
        <label htmlFor="act-title" className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
          Activity name
        </label>
        <input
          id="act-title"
          type="text"
          value={title}
          maxLength={LIMITS.titleMax}
          onChange={(e) => {
            setTitle(e.target.value);
            if (errors.title) setErrors((p) => ({ ...p, title: '' }));
          }}
          placeholder="e.g., Reading chapter 4, Evening walk"
          className="app-input w-full min-h-[46px] rounded-xl px-3.5 text-[14.5px]"
        />
        <AnimatePresence>
          {errors.title && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-[12px] mt-1.5"
              style={{ color: 'var(--status-danger)' }}
            >
              {errors.title}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Category */}
      <div>
        <label htmlFor="act-category" className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
          Category
        </label>
        <div className="relative">
          <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
            <CategoryIcon
              iconKey={selectedCategory?.iconKey || 'layers'}
              color={selectedCategory?.colorHex}
              className="w-4 h-4"
            />
          </div>
          <select
            id="act-category"
            value={categoryId}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="app-input w-full min-h-[46px] rounded-xl pl-10 pr-3.5 text-[14.5px]"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Digital App selector when Digital & Screen Time */}
      {categoryId === DIGITAL_CATEGORY_ID && (
        <div>
          <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
            Application (manual log)
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {DIGITAL_APPS.map((app) => {
              const active = appName === app;
              return (
                <button
                  key={app}
                  type="button"
                  onClick={() => {
                    setAppName(active ? '' : app);
                    if (!active && !subcategoryName) setSubcategoryName(app);
                    if (!active && !title.trim()) setTitle(`${app} session`);
                  }}
                  className={`min-h-[40px] px-2 rounded-xl text-[12px] font-medium border transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary)] text-white border-transparent'
                      : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {app}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Subcategory */}
      <div>
        <label htmlFor="act-subcategory" className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
          Subcategory <span className="text-[var(--text-muted)] font-normal">(optional)</span>
        </label>
        <input
          id="act-subcategory"
          type="text"
          list="act-subcategory-list"
          value={subcategoryName}
          maxLength={LIMITS.subcategoryNameMax}
          onChange={(e) => setSubcategoryName(e.target.value)}
          placeholder="Select or type a subcategory"
          className="app-input w-full min-h-[44px] rounded-xl px-3.5 text-[14px]"
        />
        <datalist id="act-subcategory-list">
          {(selectedCategory?.subcategories || []).map((sub) => (
            <option key={sub} value={sub} />
          ))}
        </datalist>
      </div>

      {/* Date */}
      <div>
        <label htmlFor="act-date" className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
          Date
        </label>
        <input
          id="act-date"
          type="date"
          value={activityDate}
          onChange={(e) => {
            setActivityDate(e.target.value);
            setAllowOverlapConfirmed(false);
          }}
          className="app-input w-full min-h-[44px] rounded-xl px-3.5 text-[14px] tabular-nums"
        />
        {errors.activityDate && (
          <p className="text-[12px] mt-1" style={{ color: 'var(--status-danger)' }}>
            {errors.activityDate}
          </p>
        )}
      </div>

      {/* Start / End Time */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="act-start" className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
            Start time
          </label>
          <input
            id="act-start"
            type="time"
            value={startTime}
            onChange={(e) => {
              setStartTime(e.target.value);
              setAllowOverlapConfirmed(false);
              if (errors.endTime) setErrors((p) => ({ ...p, endTime: '' }));
            }}
            className="app-input w-full min-h-[46px] rounded-xl px-3 text-[14.5px] tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="act-end" className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
            End time
          </label>
          <input
            id="act-end"
            type="time"
            value={endTime}
            onChange={(e) => {
              setEndTime(e.target.value);
              setAllowOverlapConfirmed(false);
              if (errors.endTime) setErrors((p) => ({ ...p, endTime: '' }));
            }}
            className="app-input w-full min-h-[46px] rounded-xl px-3 text-[14.5px] tabular-nums"
          />
        </div>
      </div>

      {/* Calculated duration readout + live day capture bar */}
      <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3.5 py-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
            {crossesMidnight ? (
              <Moon className="w-4 h-4 shrink-0 text-[var(--accent-secondary)]" aria-hidden="true" />
            ) : (
              <Clock className="w-4 h-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
            )}
            <span>{crossesMidnight ? 'Duration (crosses midnight)' : 'Live capture preview'}</span>
          </div>
          <span className="text-[13.5px] font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {durationMinutes > 0
              ? `${formatDuration(durationMinutes)} · ${((durationMinutes / 1440) * 100).toFixed(1)}%`
              : '—'}
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-[var(--ring-track)] overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            initial={false}
            animate={{
              width: durationMinutes > 0 ? `${Math.min(100, Math.max(1.5, (durationMinutes / 1440) * 100))}%` : '0%',
            }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            style={{
              background:
                status === 'Completed'
                  ? 'linear-gradient(90deg, #4BB587, #57D6E8)'
                  : status === 'Planned'
                    ? 'linear-gradient(90deg, #4D8DFF, #57D6E8)'
                    : '#E0A458',
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>{status === 'Completed' ? 'Adds to Completed coverage' : `${status} (tracked separately)`}</span>
          <span className="tabular-nums">of 24h</span>
        </div>
      </div>

      {errors.endTime && (
        <p className="text-[12px] -mt-2" style={{ color: 'var(--status-danger)' }}>
          {errors.endTime}
        </p>
      )}

      {/* Overlap Conflict Warning */}
      <AnimatePresence>
        {conflicts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="rounded-2xl p-3.5 border border-[var(--border-subtle)]"
            style={{ backgroundColor: 'var(--status-warning-soft)' }}
            role="alert"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--status-warning)' }}
              />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Time overlap detected
                </p>
                <div className="mt-1.5 flex flex-col gap-1.5">
                  {conflicts.slice(0, 3).map((conflict) => (
                    <div
                      key={conflict.existing.id}
                      className="text-[12px] text-[var(--text-secondary)] flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        {conflict.existing.title} · {formatTime12h(conflict.existing.startTime)}–
                        {formatTime12h(conflict.existing.endTime)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdjustToAfterConflict(conflict.existing)}
                        className="shrink-0 text-[12px] font-semibold underline underline-offset-2 text-[var(--text-primary)]"
                      >
                        Shift after
                      </button>
                    </div>
                  ))}
                </div>
                <label className="mt-2.5 flex items-center gap-2 text-[12px] text-[var(--text-primary)] cursor-pointer select-none min-h-[32px]">
                  <input
                    type="checkbox"
                    checked={allowOverlapConfirmed}
                    onChange={(e) => {
                      setAllowOverlapConfirmed(e.target.checked);
                      if (e.target.checked) setSubmitError(null);
                    }}
                    className="w-4 h-4 rounded accent-[var(--accent-primary)]"
                  />
                  Keep overlap and save (non-double-counted in daily totals)
                </label>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status */}
      <div>
        <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
          Status
        </span>
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
          {STATUS_OPTIONS.map((opt) => {
            const active = status === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setStatus(opt)}
                className={`min-h-[40px] rounded-lg text-[13px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
        {status !== 'Completed' && (
          <p className="text-[11.5px] text-[var(--text-muted)] mt-1.5">
            {status} activities are tracked separately and do not count toward recorded time.
          </p>
        )}
      </div>

      {/* Notes */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label htmlFor="act-notes" className="text-[12.5px] font-medium text-[var(--text-secondary)]">
            Notes <span className="text-[var(--text-muted)] font-normal">(optional)</span>
          </label>
          <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {notes.length}/{LIMITS.notesMax}
          </span>
        </div>
        <textarea
          id="act-notes"
          value={notes}
          maxLength={LIMITS.notesMax}
          rows={3}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add context or personal notes..."
          className="app-input w-full rounded-xl px-3.5 py-2.5 text-[14px] resize-none leading-relaxed"
        />
      </div>

      {submitError && (
        <p
          className="text-[12.5px] rounded-xl px-3 py-2.5"
          style={{
            color: 'var(--status-danger)',
            backgroundColor: 'var(--status-danger-soft)',
          }}
          role="alert"
        >
          {submitError}
        </p>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2.5 pt-1">
        {onCancel && (
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="min-h-[48px] px-5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-[14px] font-medium active:scale-[0.98] transition-transform disabled:opacity-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 min-h-[48px] px-5 rounded-xl bg-[var(--accent-primary)] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-60"
        >
          <Check className="w-4 h-4" />
          {submitting
            ? 'Saving...'
            : submitLabel || (initialActivity ? 'Save changes' : 'Save activity')}
        </button>
      </div>
    </form>
  );
}
