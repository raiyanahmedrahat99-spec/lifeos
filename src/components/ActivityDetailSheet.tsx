import { useState } from 'react';
import { Calendar, Clock, Edit3, Globe, StickyNote, Trash2 } from 'lucide-react';
import type { ActivityFormInput, ActivityRecord, CategoryDefinition } from '../types';
import {
  formatDateHeading,
  formatDuration,
  formatSubmittedTimestamp,
  formatTimeByMode,
} from '../utils/timeUtils';
import { useTimeFormat } from '../hooks/useTimeFormat';
import { BottomSheet } from './BottomSheet';
import { CategoryIcon } from './CategoryIcon';
import { ActivityForm } from './ActivityForm';
import { ConfirmDialog } from './ConfirmDialog';
import { useToast } from '../contexts/ToastContext';

interface ActivityDetailSheetProps {
  activity: ActivityRecord | null;
  categories: CategoryDefinition[];
  allActivities: ActivityRecord[];
  readOnly?: boolean;
  onClose: () => void;
  onUpdate?: (activityId: string, input: ActivityFormInput) => Promise<void>;
  onDelete?: (activityId: string) => Promise<void>;
}

export function ActivityDetailSheet({
  activity,
  categories,
  allActivities,
  readOnly = false,
  onClose,
  onUpdate,
  onDelete,
}: ActivityDetailSheetProps) {
  const [editing, setEditing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { showToast } = useToast();
  const { timeFormat } = useTimeFormat();

  const cat = activity ? categories.find((c) => c.id === activity.categoryId) : null;
  const submittedAt = activity
    ? formatSubmittedTimestamp(activity.createdAt, activity.timezone, timeFormat)
    : null;

  const handleClose = () => {
    setEditing(false);
    setConfirmOpen(false);
    onClose();
  };

  const handleConfirmDelete = async () => {
    if (!activity || !onDelete) return;
    setDeleting(true);
    try {
      await onDelete(activity.id);
      handleClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete activity.', 'error');
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const statusColor =
    activity?.status === 'Completed'
      ? 'var(--status-success)'
      : activity?.status === 'Planned'
        ? 'var(--accent-primary)'
        : 'var(--status-warning)';

  return (
    <>
      <BottomSheet
        open={Boolean(activity)}
        onClose={handleClose}
        title={editing ? 'Edit activity' : activity?.title || 'Activity'}
        subtitle={
          editing
            ? 'Adjust details and save your changes'
            : activity
              ? `${activity.categoryName}${activity.subcategoryName ? ` · ${activity.subcategoryName}` : ''}`
              : undefined
        }
      >
        {activity && editing && !readOnly && onUpdate ? (
          <ActivityForm
            categories={categories}
            existingActivities={allActivities}
            initialActivity={activity}
            onSubmit={async (input) => {
              await onUpdate(activity.id, input);
              setEditing(false);
              onClose();
            }}
            onCancel={() => setEditing(false)}
          />
        ) : activity ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-[var(--bg-card)] border border-[var(--border-subtle)]"
                style={{ color: cat?.colorHex || 'var(--accent-primary)' }}
              >
                <CategoryIcon iconKey={cat?.iconKey || 'layers'} className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-[var(--text-secondary)]">Status</p>
                <p className="text-[14.5px] font-semibold" style={{ color: statusColor }}>
                  {activity.status}
                  {activity.appName ? ` · ${activity.appName}` : ''}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[12px] text-[var(--text-secondary)]">Duration</p>
                <p className="text-[15px] font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatDuration(activity.durationMinutes)}
                </p>
              </div>
            </div>

            <div className="flex flex-col divide-y divide-[var(--border-subtle)] rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3.5">
              <div className="py-3 flex items-center gap-3 text-[13.5px]">
                <Calendar className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <span className="text-[var(--text-secondary)] flex-1">Date</span>
                <span className="font-medium text-[var(--text-primary)] tabular-nums">
                  {formatDateHeading(activity.activityDate)}
                </span>
              </div>
              <div className="py-3 flex items-center gap-3 text-[13.5px]">
                <Clock className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <span className="text-[var(--text-secondary)] flex-1">Time range</span>
                <span className="font-medium text-[var(--text-primary)] tabular-nums">
                  {formatTimeByMode(activity.startTime, timeFormat)} –{' '}
                  {formatTimeByMode(activity.endTime, timeFormat)}
                  {activity.crossesMidnight ? ' (+1d)' : ''}
                </span>
              </div>
              {submittedAt && (
                <div className="py-3 flex items-center gap-3 text-[13.5px]">
                  <Clock className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" />
                  <span className="text-[var(--text-secondary)] flex-1">Submitted at</span>
                  <span className="font-medium text-[var(--accent-secondary)] tabular-nums">
                    {submittedAt}
                  </span>
                </div>
              )}
              <div className="py-3 flex items-center gap-3 text-[13.5px]">
                <Globe className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <span className="text-[var(--text-secondary)] flex-1">Timezone</span>
                <span className="font-medium text-[var(--text-primary)] truncate max-w-[180px]">
                  {activity.timezone}
                </span>
              </div>
            </div>

            {activity.notes && (
              <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-3.5">
                <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">
                  <StickyNote className="w-3.5 h-3.5" />
                  <span>Notes</span>
                </div>
                <p className="text-[13.5px] text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                  {activity.notes}
                </p>
              </div>
            )}

            {readOnly ? (
              <p className="text-[12px] text-[var(--text-muted)] text-center pt-1">
                View only. Activity entries are managed by the user.
              </p>
            ) : (
              <div className="flex items-center gap-2.5 pt-2">
                {onUpdate && (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="flex-1 min-h-[46px] px-4 rounded-xl bg-[var(--accent-primary)] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                  >
                    <Edit3 className="w-4 h-4" />
                    Edit
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="min-h-[46px] px-4 rounded-xl border border-[var(--border-subtle)] text-[14px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                    style={{
                      backgroundColor: 'var(--status-danger-soft)',
                      color: 'var(--status-danger)',
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                )}
              </div>
            )}
          </div>
        ) : null}
      </BottomSheet>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete activity record?"
        description={
          activity
            ? `This will permanently remove "${activity.title}" from ${formatDateHeading(activity.activityDate)}.`
            : ''
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
