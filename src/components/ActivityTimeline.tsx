import { motion } from 'framer-motion';
import { ChevronRight, StickyNote } from 'lucide-react';
import type { ActivityRecord, CategoryDefinition } from '../types';
import {
  formatDuration,
  formatSubmittedTimestamp,
  formatTimeByMode,
} from '../utils/timeUtils';
import { useTimeFormat } from '../hooks/useTimeFormat';
import { CategoryIcon } from './CategoryIcon';

interface ActivityTimelineProps {
  activities: ActivityRecord[];
  categories: CategoryDefinition[];
  onSelect: (activity: ActivityRecord) => void;
}

export function ActivityTimeline({ activities, categories, onSelect }: ActivityTimelineProps) {
  const { timeFormat } = useTimeFormat();
  const catMap = new Map(categories.map((c) => [c.id, c]));

  return (
    <div className="relative flex flex-col">
      {activities.map((activity, idx) => {
        const cat = catMap.get(activity.categoryId);
        const accentColor = cat?.colorHex || '#4D8DFF';
        const isLast = idx === activities.length - 1;
        const statusColor =
          activity.status === 'Completed'
            ? 'var(--status-success)'
            : activity.status === 'Planned'
              ? 'var(--accent-primary)'
              : 'var(--status-warning)';

        return (
          <motion.button
            key={activity.id}
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: Math.min(idx * 0.035, 0.28), ease: [0.16, 1, 0.3, 1] }}
            onClick={() => onSelect(activity)}
            className="group relative flex items-stretch gap-3 text-left w-full py-2.5 px-1 rounded-2xl hover:bg-[var(--bg-elevated)]/60 active:scale-[0.99] transition-all"
          >
            {/* Timeline Spine & Icon */}
            <div className="relative flex flex-col items-center shrink-0 w-9">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                style={{ color: accentColor }}
              >
                <CategoryIcon iconKey={cat?.iconKey || 'layers'} className="w-4 h-4" />
              </div>
              {!isLast && (
                <div
                  className="w-px flex-1 mt-1.5 bg-[var(--border-subtle)] min-h-[16px]"
                  aria-hidden="true"
                />
              )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 py-0.5 border-b border-[var(--border-subtle)] pb-3 group-last:border-b-0">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[14.5px] font-semibold text-[var(--text-primary)] truncate leading-snug">
                  {activity.title}
                </p>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[13px] font-mono font-medium tabular-nums text-[var(--text-primary)]">
                    {formatDuration(activity.durationMinutes)}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-[12px] text-[var(--text-secondary)]">
                <span className="tabular-nums">
                  {formatTimeByMode(activity.startTime, timeFormat)} –{' '}
                  {formatTimeByMode(activity.endTime, timeFormat)}
                  {activity.crossesMidnight ? ' (+1d)' : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[140px]">
                  {activity.appName || activity.subcategoryName || activity.categoryName}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11.5px]">
                <span className="font-medium" style={{ color: statusColor }}>
                  {activity.status}
                </span>
                {(() => {
                  const sentAt = formatSubmittedTimestamp(
                    activity.createdAt,
                    activity.timezone,
                    timeFormat,
                  );
                  return sentAt ? (
                    <>
                      <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                      <span className="text-[var(--text-muted)] tabular-nums">
                        Sent {sentAt}
                      </span>
                    </>
                  ) : null;
                })()}
                {activity.notes && (
                  <>
                    <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                      <StickyNote className="w-3 h-3" aria-hidden="true" />
                      Note
                    </span>
                  </>
                )}
              </div>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}
