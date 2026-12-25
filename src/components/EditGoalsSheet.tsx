import { useEffect, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import {
  MAX_GOAL_MINUTES,
  MIN_GOAL_MINUTES,
  clampGoalMinutes,
  cloneDefaultGoals,
  type DailyGoalConfig,
} from '../utils/goalsAndStreakUtils';
import { formatDuration } from '../utils/timeUtils';
import { BottomSheet } from './BottomSheet';
import { CategoryIcon } from './CategoryIcon';

interface EditGoalsSheetProps {
  open: boolean;
  goals: DailyGoalConfig[];
  onClose: () => void;
  onSave: (nextGoals: DailyGoalConfig[]) => void;
  onResetDefaults: () => void;
}

const HOUR_OPTIONS = Array.from({ length: 17 }, (_, i) => i); // 0..16
const MINUTE_OPTIONS = [0, 15, 30, 45];

export function EditGoalsSheet({
  open,
  goals,
  onClose,
  onSave,
  onResetDefaults,
}: EditGoalsSheetProps) {
  const [draft, setDraft] = useState<DailyGoalConfig[]>(() => goals.map((g) => ({ ...g })));

  useEffect(() => {
    if (open) {
      setDraft(goals.map((g) => ({ ...g })));
    }
  }, [open, goals]);

  const updateGoal = (
    id: DailyGoalConfig['id'],
    updater: (goal: DailyGoalConfig) => DailyGoalConfig,
  ) => {
    setDraft((prev) => prev.map((goal) => (goal.id === id ? updater(goal) : goal)));
  };

  const handleAdjust = (id: DailyGoalConfig['id'], deltaMinutes: number) => {
    updateGoal(id, (goal) => ({
      ...goal,
      targetMinutes: clampGoalMinutes(goal.targetMinutes + deltaMinutes),
    }));
  };

  const handleSelectTime = (id: DailyGoalConfig['id'], hours: number, minutes: number) => {
    updateGoal(id, (goal) => ({
      ...goal,
      targetMinutes: clampGoalMinutes(hours * 60 + minutes),
    }));
  };

  const handleReset = () => {
    setDraft(cloneDefaultGoals());
    onResetDefaults();
  };

  const handleSave = () => {
    onSave(draft.map((g) => ({ ...g, targetMinutes: clampGoalMinutes(g.targetMinutes) })));
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Edit daily goals"
      subtitle="Customize targets saved for your account"
    >
      <div className="flex flex-col gap-3">
        {draft.map((goal) => {
          const hours = Math.floor(goal.targetMinutes / 60);
          const minutes = goal.targetMinutes % 60;
          const canDecrease = goal.targetMinutes > MIN_GOAL_MINUTES;
          const canIncrease = goal.targetMinutes < MAX_GOAL_MINUTES;

          return (
            <div
              key={goal.id}
              className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-3.5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0"
                    style={{
                      color: goal.enabled ? 'var(--accent-secondary)' : 'var(--text-muted)',
                    }}
                  >
                    <CategoryIcon iconKey={goal.iconKey} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                      {goal.label}
                    </p>
                    <p className="text-[11.5px] text-[var(--text-muted)]">
                      {goal.mode === 'max' ? 'Daily maximum limit' : 'Daily minimum target'}
                    </p>
                  </div>
                </div>

                {/* Accessible Toggle Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={goal.enabled}
                  aria-label={`Toggle ${goal.label}`}
                  onClick={() => updateGoal(goal.id, (g) => ({ ...g, enabled: !g.enabled }))}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
                    goal.enabled
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-elevated)] border-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      goal.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {goal.enabled && (
                <div className="pt-2.5 border-t border-[var(--border-subtle)] flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={!canDecrease}
                      onClick={() => handleAdjust(goal.id, -15)}
                      aria-label={`Decrease ${goal.label} by 15 minutes`}
                      className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35 active:scale-95 transition-transform"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <div className="text-center">
                      <p className="font-mono text-[18px] font-semibold tabular-nums text-[var(--text-primary)] leading-tight">
                        {formatDuration(goal.targetMinutes)}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {goal.mode === 'max' ? 'max per day' : 'per day'}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!canIncrease}
                      onClick={() => handleAdjust(goal.id, 15)}
                      aria-label={`Increase ${goal.label} by 15 minutes`}
                      className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35 active:scale-95 transition-transform"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-[var(--text-muted)]">Hours</span>
                      <select
                        value={hours}
                        onChange={(e) =>
                          handleSelectTime(goal.id, Number.parseInt(e.target.value, 10), minutes)
                        }
                        className="app-input rounded-xl px-3 py-2 text-[13px] font-mono tabular-nums"
                      >
                        {HOUR_OPTIONS.map((h) => (
                          <option key={h} value={h} className="bg-[#101827] text-[#F4F7FC]">
                            {h}h
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-[var(--text-muted)]">Minutes</span>
                      <select
                        value={minutes}
                        disabled={hours === 16}
                        onChange={(e) =>
                          handleSelectTime(goal.id, hours, Number.parseInt(e.target.value, 10))
                        }
                        className="app-input rounded-xl px-3 py-2 text-[13px] font-mono tabular-nums disabled:opacity-45"
                      >
                        {MINUTE_OPTIONS.map((m) => (
                          <option key={m} value={m} className="bg-[#101827] text-[#F4F7FC]">
                            {m}m
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <div className="pt-2 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleSave}
            className="w-full min-h-[46px] rounded-2xl text-white text-[14px] font-semibold active:scale-[0.98] transition-transform"
            style={{
              background: 'linear-gradient(135deg, #4D8DFF 0%, #3472EE 100%)',
              boxShadow: '0 8px 20px rgba(77, 141, 255, 0.26)',
            }}
          >
            Save goals
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="w-full min-h-[42px] rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset defaults</span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
