import React from 'react';
import { Check, ChevronRight } from 'lucide-react';

export type StoryFlowPreset = 'fab' | 'diy' | 'life';

export interface ThreeStepStage {
  index: 0 | 1 | 2;
  numLabel: string;
  label: string;
}

const FLOW_STAGE_PRESETS: Record<StoryFlowPreset, readonly ThreeStepStage[]> = {
  fab: [
    { index: 0, numLabel: '①', label: '發現異狀' },
    { index: 1, numLabel: '②', label: '檢查處理' },
    { index: 2, numLabel: '③', label: '確認完工' },
  ],
  diy: [
    { index: 0, numLabel: '①', label: '檢查備料' },
    { index: 1, numLabel: '②', label: '拆裝調校' },
    { index: 2, numLabel: '③', label: '試車完工' },
  ],
  life: [
    { index: 0, numLabel: '①', label: '情境開場' },
    { index: 1, numLabel: '②', label: '核心互動' },
    { index: 2, numLabel: '③', label: '確認收尾' },
  ],
};

export function resolveStoryFlowPreset(themeOrDomain?: string): StoryFlowPreset {
  const lower = String(themeOrDomain || '').toLowerCase();
  if (
    lower.includes('cleanroom') ||
    lower.includes('workplace') ||
    lower.includes('fab') ||
    lower.includes('aoi') ||
    lower.includes('smt') ||
    lower.includes('alarm') ||
    lower.includes('machine')
  ) {
    return 'fab';
  }
  if (lower.includes('moto') || lower.includes('diy') || lower.includes('car') || lower.includes('tool')) {
    return 'diy';
  }
  return 'life';
}

export function computeActiveThreeStepStage(currentIndex: number, totalSteps: number): 0 | 1 | 2 {
  const safeTotal = Math.max(1, totalSteps);
  const safeIdx = Math.max(0, Math.min(safeTotal - 1, currentIndex));
  if (safeTotal <= 1) return 0;
  if (safeTotal === 2) return safeIdx === 0 ? 0 : 2;
  if (safeIdx === 0) return 0;
  if (safeIdx >= safeTotal - 1) return 2;
  return 1;
}

interface StoryThreeStepBarProps {
  currentIndex: number;
  totalSteps: number;
  themeOrDomain?: string;
  /** 可選自訂 3 階段名稱（例如 AOI 流程步驟或角色扮演 3 階段） */
  customLabels?: [string, string, string];
  onSelectStage?: (stageIndex: 0 | 1 | 2) => void;
  className?: string;
}

/**
 * 故事與實戰對話頂部極簡 3 步驟流程條
 * 隨播放進度自動亮起對應階段，把英文綁定進動作記憶
 */
export const StoryThreeStepBar: React.FC<StoryThreeStepBarProps> = ({
  currentIndex,
  totalSteps,
  themeOrDomain,
  customLabels,
  onSelectStage,
  className = '',
}) => {
  const preset = resolveStoryFlowPreset(themeOrDomain);
  const stages: ThreeStepStage[] = customLabels
    ? [
        { index: 0, numLabel: '①', label: customLabels[0] },
        { index: 1, numLabel: '②', label: customLabels[1] },
        { index: 2, numLabel: '③', label: customLabels[2] },
      ]
    : [...FLOW_STAGE_PRESETS[preset]];

  const activeStage = computeActiveThreeStepStage(currentIndex, totalSteps);

  return (
    <div
      role="group"
      aria-label="三階段情境流程進度"
      data-testid="story-three-step-bar"
      className={`flex items-center justify-between gap-1 rounded-xl bg-slate-950/85 border border-slate-800 px-2.5 py-1.5 ${className}`}
    >
      {stages.map((stage, idx) => {
        const isActive = stage.index === activeStage;
        const isDone = stage.index < activeStage;
        const InteractiveTag = onSelectStage ? 'button' : 'div';
        return (
          <React.Fragment key={stage.index}>
            <InteractiveTag
              {...(onSelectStage
                ? {
                    type: 'button' as const,
                    onClick: () => onSelectStage(stage.index),
                  }
                : {})}
              className={`flex-1 min-w-0 flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[11px] sm:text-xs font-black transition-all whitespace-nowrap ${
                onSelectStage ? 'cursor-pointer' : ''
              } ${
                isActive
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : isDone
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isDone ? (
                <Check className="w-3 h-3 shrink-0" />
              ) : (
                <span className="shrink-0">{stage.numLabel}</span>
              )}
              <span className="truncate">{stage.label}</span>
            </InteractiveTag>
            {idx < stages.length - 1 && (
              <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
