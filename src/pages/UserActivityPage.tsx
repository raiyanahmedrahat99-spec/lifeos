import { useMemo, useState } from 'react';
import { Clock, Plus } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { DEFAULT_CATEGORIES } from '../config/categories';
import type { ActivityRecord, AppRoute } from '../types';
import { MobileShell } from '../layouts/MobileShell';
import { UserBottomNav } from '../layouts/UserBottomNav';
import { ActivityTimeline } from '../components/ActivityTimeline';
import { ActivityDetailSheet } from '../components/ActivityDetailSheet';
import { CategoryIcon } from '../components/CategoryIcon';
import { EmptyState } from '../components/States';

interface UserActivityPageProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function UserActivityPage({
  currentRoute,
  onNavigate,
}: UserActivityPageProps) {
  const { showToast } = useToast();
  const {
    activities,
    allCategories,
    customCategories,
    openQuickAdd,
    editActivity,
    deleteActivity,
  } = useData();

  const [activeTab, setActiveTab] = useState<'records' | 'categories'>('records');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Completed' | 'Planned' | 'Skipped'>('All');
  const [selectedActivity, setSelectedActivity] = useState<ActivityRecord | null>(null);

  const filteredRecords = useMemo(() => {
    return activities
      .filter((a) => (statusFilter === 'All' ? true : a.status === statusFilter))
      .sort((a, b) => {
        const d = b.activityDate.localeCompare(a.activityDate);
        if (d !== 0) return d;
        return b.startTime.localeCompare(a.startTime);
      });
  }, [activities, statusFilter]);

  return (
    <MobileShell
      bottomNav={
        <UserBottomNav
          currentRoute={currentRoute}
          onNavigate={onNavigate}
        />
      }
    >
      <div className="pt-4 pb-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
              Activities
            </h1>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
              Log your time using assigned categories
            </p>
          </div>
          <button
            type="button"
            onClick={() => openQuickAdd()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent-primary)] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 active:scale-[0.98] transition-transform shrink-0"
          >
            <Plus className="w-4 h-4" />
            Log
          </button>
        </div>

        {/* Segmented Control */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setActiveTab('records')}
            className={`min-h-[40px] rounded-xl text-[13px] font-semibold transition-colors ${
              activeTab === 'records'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            All records ({activities.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`min-h-[40px] rounded-xl text-[13px] font-semibold transition-colors ${
              activeTab === 'categories'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Categories ({allCategories.length})
          </button>
        </div>

        {activeTab === 'records' ? (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(['All', 'Completed', 'Planned', 'Skipped'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-[12.5px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    statusFilter === status
                      ? 'bg-[var(--accent-primary)] text-white border-transparent'
                      : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            <div className="app-surface-card rounded-3xl p-4">
              {filteredRecords.length === 0 ? (
                <EmptyState
                  icon={Clock}
                  title={statusFilter === 'All' ? 'No activities yet' : `No ${statusFilter.toLowerCase()} entries`}
                  description="Tap Log to add your daily activities using categories set by the Administrator."
                />
              ) : (
                <ActivityTimeline
                  activities={filteredRecords}
                  categories={allCategories}
                  onSelect={setSelectedActivity}
                />
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-4">
            {customCategories.length > 0 && (
              <section className="app-surface-card rounded-3xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    Custom categories
                  </h2>
                  <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                    {customCategories.length}
                  </span>
                </div>
                <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
                  {customCategories.map((cat) => (
                    <div key={cat.id} className="py-3 flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0"
                        style={{ color: cat.colorHex }}
                      >
                        <CategoryIcon iconKey={cat.iconKey} className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-medium text-[var(--text-primary)] truncate">
                          {cat.name}
                        </p>
                        <p className="text-[11.5px] text-[var(--text-muted)] truncate">
                          {cat.subcategories.length > 0
                            ? cat.subcategories.join(', ')
                            : 'No subcategories'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="app-surface-card rounded-3xl p-4">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-2">
                Core categories ({DEFAULT_CATEGORIES.length})
              </h2>
              <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
                {DEFAULT_CATEGORIES.map((cat) => (
                  <div key={cat.id} className="py-2.5 flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0"
                      style={{ color: cat.colorHex }}
                    >
                      <CategoryIcon iconKey={cat.iconKey} className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-medium text-[var(--text-primary)] truncate">
                        {cat.name}
                      </p>
                      <p className="text-[11.5px] text-[var(--text-muted)] truncate">
                        {cat.subcategories.slice(0, 4).join(' · ')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      <ActivityDetailSheet
        activity={selectedActivity}
        categories={allCategories}
        allActivities={activities}
        onClose={() => setSelectedActivity(null)}
        onUpdate={async (id, input) => {
          await editActivity(id, input);
          showToast('Activity updated.', 'success');
        }}
        onDelete={async (id) => {
          await deleteActivity(id);
          showToast('Activity deleted.', 'success');
        }}
      />
    </MobileShell>
  );
}
