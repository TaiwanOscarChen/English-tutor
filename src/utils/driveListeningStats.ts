import type { DriveAudioChannelId } from './driveKnowledgeRadioEngine';

export interface DriveListeningStats {
  totalSentencesHeard: number;
  totalDriveSeconds: number;
  lastUpdatedAt: number;
}

export interface DriveResumeCheckpoint {
  channel: DriveAudioChannelId;
  trackIndex: number;
  sceneIndex?: number;
  en: string;
  zh: string;
  contextLabel?: string;
  updatedAt: number;
}

export const DRIVE_STATS_STORAGE_KEY = 'fse_drive_stats_v1';
export const DRIVE_RESUME_CHECKPOINT_KEY = 'fse_drive_resume_checkpoint_v1';
export const DRIVE_STATS_UPDATED_EVENT = 'fse-drive-stats-updated';

export function loadDriveListeningStats(): DriveListeningStats {
  if (typeof window === 'undefined') {
    return { totalSentencesHeard: 0, totalDriveSeconds: 0, lastUpdatedAt: 0 };
  }
  try {
    const raw = localStorage.getItem(DRIVE_STATS_STORAGE_KEY);
    if (!raw) return { totalSentencesHeard: 0, totalDriveSeconds: 0, lastUpdatedAt: 0 };
    const parsed = JSON.parse(raw);
    return {
      totalSentencesHeard: Math.max(0, Number(parsed?.totalSentencesHeard) || 0),
      totalDriveSeconds: Math.max(0, Number(parsed?.totalDriveSeconds) || 0),
      lastUpdatedAt: Number(parsed?.lastUpdatedAt) || 0,
    };
  } catch {
    return { totalSentencesHeard: 0, totalDriveSeconds: 0, lastUpdatedAt: 0 };
  }
}

export function recordSentenceHeard(estimatedSeconds: number = 8): DriveListeningStats {
  const prev = loadDriveListeningStats();
  const next: DriveListeningStats = {
    totalSentencesHeard: prev.totalSentencesHeard + 1,
    totalDriveSeconds: prev.totalDriveSeconds + Math.max(2, Math.round(estimatedSeconds)),
    lastUpdatedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DRIVE_STATS_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(DRIVE_STATS_UPDATED_EVENT, { detail: next }));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function getTotalDriveMinutes(stats: DriveListeningStats): number {
  return Math.max(0, Math.round(stats.totalDriveSeconds / 60));
}

export function loadDriveResumeCheckpoint(): DriveResumeCheckpoint | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DRIVE_RESUME_CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.channel || !parsed.en) return null;
    return {
      channel: parsed.channel as DriveAudioChannelId,
      trackIndex: Math.max(0, Number(parsed.trackIndex) || 0),
      sceneIndex: typeof parsed.sceneIndex === 'number' ? parsed.sceneIndex : undefined,
      en: String(parsed.en),
      zh: String(parsed.zh || ''),
      contextLabel: parsed.contextLabel ? String(parsed.contextLabel) : undefined,
      updatedAt: Number(parsed.updatedAt) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveDriveResumeCheckpoint(checkpoint: Omit<DriveResumeCheckpoint, 'updatedAt'>): void {
  if (typeof window === 'undefined' || !checkpoint.en.trim()) return;
  try {
    const payload: DriveResumeCheckpoint = {
      ...checkpoint,
      updatedAt: Date.now(),
    };
    localStorage.setItem(DRIVE_RESUME_CHECKPOINT_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function clearDriveResumeCheckpoint(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(DRIVE_RESUME_CHECKPOINT_KEY);
  } catch {
    // ignore
  }
}
