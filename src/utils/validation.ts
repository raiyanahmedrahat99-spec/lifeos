import type { ActivityFormInput, ValidationResult } from '../types';
import { calculateIntervalDuration, timeStringToMinutes } from './timeUtils';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
export const HTTPS_URL_REGEX = /^$|^https:\/\/.+/;
export const COLOR_HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

export const LIMITS = {
  idMax: 128,
  titleMax: 120,
  categoryNameMax: 60,
  subcategoryNameMax: 60,
  appNameMax: 40,
  notesMax: 1000,
  timezoneMax: 80,
  displayNameMax: 60,
  emailMax: 160,
  photoUrlMax: 500,
  reflectionMax: 1000,
  maxSubcategories: 25,
  subcategoryItemMax: 50,
} as const;

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function slugifyId(input: string, fallbackPrefix = 'item'): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

export function validateActivityForm(input: ActivityFormInput): ValidationResult {
  const errors: Record<string, string> = {};
  const title = input.title.trim();

  if (!title) {
    errors.title = 'Enter an activity name.';
  } else if (title.length > LIMITS.titleMax) {
    errors.title = `Activity name must be ${LIMITS.titleMax} characters or fewer.`;
  }

  if (!input.categoryId || !ID_REGEX.test(input.categoryId)) {
    errors.categoryId = 'Select a valid category.';
  }

  if (!input.categoryName.trim() || input.categoryName.trim().length > LIMITS.categoryNameMax) {
    errors.categoryName = 'Category name is required.';
  }

  if (input.subcategoryName && input.subcategoryName.trim().length > LIMITS.subcategoryNameMax) {
    errors.subcategoryName = `Subcategory must be ${LIMITS.subcategoryNameMax} characters or fewer.`;
  }

  if (input.appName && input.appName.trim().length > LIMITS.appNameMax) {
    errors.appName = `App name must be ${LIMITS.appNameMax} characters or fewer.`;
  }

  if (!DATE_REGEX.test(input.activityDate)) {
    errors.activityDate = 'Select a valid date.';
  }

  if (!TIME_REGEX.test(input.startTime)) {
    errors.startTime = 'Enter a valid start time.';
  }

  if (!TIME_REGEX.test(input.endTime)) {
    errors.endTime = 'Enter a valid end time.';
  }

  if (TIME_REGEX.test(input.startTime) && TIME_REGEX.test(input.endTime)) {
    const startMin = timeStringToMinutes(input.startTime);
    const endMin = timeStringToMinutes(input.endTime);
    if (startMin === endMin) {
      errors.endTime = 'End time must be different from start time.';
    } else {
      const { durationMinutes } = calculateIntervalDuration(input.startTime, input.endTime);
      if (durationMinutes < 1 || durationMinutes > 1440) {
        errors.endTime = 'Activity duration must be between 1 minute and 24 hours.';
      }
    }
  }

  if (!['Completed', 'Planned', 'Skipped'].includes(input.status)) {
    errors.status = 'Select a valid status.';
  }

  if (input.notes && input.notes.length > LIMITS.notesMax) {
    errors.notes = `Notes must be ${LIMITS.notesMax} characters or fewer.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateCategoryForm(name: string, colorHex: string, subcategories: string[]): ValidationResult {
  const errors: Record<string, string> = {};
  const trimmed = name.trim();
  if (!trimmed) {
    errors.name = 'Category name is required.';
  } else if (trimmed.length > LIMITS.categoryNameMax) {
    errors.name = `Keep category name within ${LIMITS.categoryNameMax} characters.`;
  }
  if (!COLOR_HEX_REGEX.test(colorHex)) {
    errors.colorHex = 'Select a valid color.';
  }
  if (subcategories.length > LIMITS.maxSubcategories) {
    errors.subcategories = `Maximum ${LIMITS.maxSubcategories} subcategories allowed.`;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateReflectionFields(
  wentWell: string,
  toImprove: string,
  personalNotes: string,
): ValidationResult {
  const errors: Record<string, string> = {};
  if (wentWell.length > LIMITS.reflectionMax) {
    errors.wentWell = `Keep under ${LIMITS.reflectionMax} characters.`;
  }
  if (toImprove.length > LIMITS.reflectionMax) {
    errors.toImprove = `Keep under ${LIMITS.reflectionMax} characters.`;
  }
  if (personalNotes.length > LIMITS.reflectionMax) {
    errors.personalNotes = `Keep under ${LIMITS.reflectionMax} characters.`;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateProfileEdit(displayName: string, photoUrl: string): ValidationResult {
  const errors: Record<string, string> = {};
  const trimmedName = displayName.trim();
  if (!trimmedName) {
    errors.displayName = 'Display name is required.';
  } else if (trimmedName.length > LIMITS.displayNameMax) {
    errors.displayName = `Display name must be ${LIMITS.displayNameMax} characters or fewer.`;
  }
  const trimmedUrl = photoUrl.trim();
  if (trimmedUrl && (trimmedUrl.length > LIMITS.photoUrlMax || !HTTPS_URL_REGEX.test(trimmedUrl))) {
    errors.photoUrl = 'Profile image URL must start with https://.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
