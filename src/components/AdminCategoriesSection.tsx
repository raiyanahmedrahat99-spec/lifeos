import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  ADMIN_PRESET_CATEGORIES,
  AVAILABLE_ICON_KEYS,
  CATEGORY_COLOR_PALETTE,
  type PresetCategoryTemplate,
} from '../config/categories';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import type { CustomCategory } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { BottomSheet } from './BottomSheet';
import { ConfirmDialog } from './ConfirmDialog';

export function AdminCategoriesSection() {
  const { allCategories, customCategories, addCategory, editCategory, removeCategory } = useData();
  const { showToast } = useToast();

  const [showAllPresets, setShowAllPresets] = useState(false);
  const [addingPresetName, setAddingPresetName] = useState<string | null>(null);

  // Create / edit sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CustomCategory | null>(null);
  const [name, setName] = useState('');
  const [iconKey, setIconKey] = useState<string>('utensils');
  const [colorHex, setColorHex] = useState<string>(CATEGORY_COLOR_PALETTE[3]);
  const [subcategoriesText, setSubcategoriesText] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<CustomCategory | null>(null);

  const existingCategoryNames = useMemo(() => {
    return new Set(allCategories.map((c) => c.name.trim().toLowerCase()));
  }, [allCategories]);

  const visiblePresets = showAllPresets
    ? ADMIN_PRESET_CATEGORIES
    : ADMIN_PRESET_CATEGORIES.slice(0, 6);

  const openCreateSheet = () => {
    setEditingCategory(null);
    setName('');
    setIconKey('utensils');
    setColorHex(CATEGORY_COLOR_PALETTE[3]);
    setSubcategoriesText('');
    setSheetOpen(true);
  };

  const openEditSheet = (cat: CustomCategory) => {
    setEditingCategory(cat);
    setName(cat.name);
    setIconKey(cat.iconKey);
    setColorHex(cat.colorHex);
    setSubcategoriesText(cat.subcategories.join(', '));
    setSheetOpen(true);
  };

  const handleQuickAddPreset = async (preset: PresetCategoryTemplate) => {
    if (addingPresetName || existingCategoryNames.has(preset.name.toLowerCase())) return;
    setAddingPresetName(preset.name);
    try {
      await addCategory({
        name: preset.name,
        iconKey: preset.iconKey,
        colorHex: preset.colorHex,
        subcategories: preset.subcategories,
      });
      showToast(`${preset.name} added to categories.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add category.', 'error');
    } finally {
      setAddingPresetName(null);
    }
  };

  const handleSaveSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      showToast('Enter a category name.', 'error');
      return;
    }
    const parsedSubs = subcategoriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      if (editingCategory) {
        await editCategory(editingCategory.id, {
          name: cleanName,
          iconKey,
          colorHex,
          subcategories: parsedSubs,
        });
        showToast('Category updated.', 'success');
      } else {
        await addCategory({
          name: cleanName,
          iconKey,
          colorHex,
          subcategories: parsedSubs,
        });
        showToast(`${cleanName} created.`, 'success');
      }
      setSheetOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await removeCategory(deleteTarget.id);
      showToast(`${deleteTarget.name} removed.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete category.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <>
      <section className="app-surface-card rounded-3xl p-4 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Categories
            </h2>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
              {allCategories.length} total · {customCategories.length} added
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateSheet}
            className="min-h-[38px] px-3 rounded-xl bg-[var(--accent-primary)] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 active:scale-[0.98] transition-transform shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
        </div>

        {/* One-tap realistic preset categories */}
        <div>
          <p className="text-[11.5px] font-medium text-[var(--text-secondary)] mb-2">
            Quick add presets
          </p>
          <div className="grid grid-cols-2 gap-2">
            {visiblePresets.map((preset) => {
              const alreadyAdded = existingCategoryNames.has(preset.name.toLowerCase());
              const isBusy = addingPresetName === preset.name;
              return (
                <button
                  key={preset.name}
                  type="button"
                  disabled={alreadyAdded || isBusy}
                  onClick={() => handleQuickAddPreset(preset)}
                  className={`min-h-[48px] px-2.5 py-2 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-[0.98] ${
                    alreadyAdded
                      ? 'bg-[var(--bg-secondary)] border-[var(--border-subtle)] opacity-70 cursor-default'
                      : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className="w-8 h-8 rounded-xl bg-[#0A1120] border border-[var(--border-subtle)] flex items-center justify-center shrink-0"
                    style={{ color: preset.colorHex }}
                  >
                    <CategoryIcon iconKey={preset.iconKey} className="w-4 h-4" strokeWidth={1.65} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[12.5px] font-medium text-[var(--text-primary)] truncate">
                      {preset.name}
                    </span>
                    <span className="block text-[10.5px] text-[var(--text-muted)]">
                      {alreadyAdded ? 'Added' : isBusy ? 'Adding...' : 'Tap to add'}
                    </span>
                  </span>
                  {alreadyAdded ? (
                    <Check className="w-3.5 h-3.5 text-[var(--status-success)] shrink-0" />
                  ) : (
                    <Plus className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowAllPresets((prev) => !prev)}
            className="mt-2.5 w-full min-h-[36px] rounded-xl border border-[var(--border-subtle)] bg-[#0A1120] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            {showAllPresets ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Show fewer presets
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Show all {ADMIN_PRESET_CATEGORIES.length} presets
              </>
            )}
          </button>
        </div>

        {/* Active custom categories */}
        {customCategories.length > 0 && (
          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <p className="text-[11.5px] font-medium text-[var(--text-secondary)] mb-1.5">
              Added categories ({customCategories.length})
            </p>
            <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
              {customCategories.map((cat) => (
                <div key={cat.id} className="py-2.5 flex items-center gap-3">
                  <span
                    className="w-9 h-9 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0"
                    style={{ color: cat.colorHex }}
                  >
                    <CategoryIcon iconKey={cat.iconKey} className="w-4 h-4" strokeWidth={1.65} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                      {cat.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {cat.subcategories.length > 0
                        ? cat.subcategories.join(' · ')
                        : 'No subcategories'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditSheet(cat)}
                      aria-label={`Edit ${cat.name}`}
                      className="w-8 h-8 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cat)}
                      aria-label={`Delete ${cat.name}`}
                      className="w-8 h-8 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--status-danger)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Create / Edit Category Sheet */}
      <BottomSheet
        open={sheetOpen}
        title={editingCategory ? 'Edit category' : 'New category'}
        onClose={() => setSheetOpen(false)}
      >
        <form onSubmit={handleSaveSheet} className="flex flex-col gap-4 pb-2">
          <div>
            <label
              htmlFor="cat-name"
              className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5"
            >
              Category name
            </label>
            <input
              id="cat-name"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Meals, Lunch, Fast Food"
              className="app-input w-full min-h-[46px] rounded-xl px-3.5 text-[14px]"
            />
          </div>

          <div>
            <span className="block text-[12px] font-medium text-[var(--text-secondary)] mb-2">
              Icon
            </span>
            <div className="grid grid-cols-6 gap-2 max-h-[210px] overflow-y-auto pr-0.5">
              {AVAILABLE_ICON_KEYS.map((key) => {
                const selected = iconKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setIconKey(key)}
                    aria-label={key}
                    className={`aspect-square rounded-xl border flex items-center justify-center transition-all ${
                      selected
                        ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                        : 'bg-[#0A1120] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                    style={selected ? { color: colorHex } : undefined}
                  >
                    <CategoryIcon iconKey={key} className="w-[18px] h-[18px]" strokeWidth={1.65} />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-[12px] font-medium text-[var(--text-secondary)] mb-2">
              Accent color
            </span>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLOR_PALETTE.map((hex) => {
                const selected = colorHex === hex;
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColorHex(hex)}
                    aria-label={hex}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      selected ? 'scale-110 border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="cat-subs"
              className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5"
            >
              Subcategories (comma separated)
            </label>
            <input
              id="cat-subs"
              type="text"
              value={subcategoriesText}
              onChange={(e) => setSubcategoriesText(e.target.value)}
              placeholder="e.g., Home Meal, Rice Bowl, Takeout"
              className="app-input w-full min-h-[46px] rounded-xl px-3.5 text-[14px]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[var(--accent-primary)] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Saving...' : editingCategory ? 'Update category' : 'Add category'}
          </button>
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name || ''}"?`}
        description="Existing activity logs that already used this category will remain intact."
        confirmLabel="Delete"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
