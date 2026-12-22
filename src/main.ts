import type { PlayerCard } from './data/players';
import type { DraftResult, Mode } from './draft/aiPick';
import { mountDraft } from './ui/draft';
import { runMatch } from './ui/runMatch';
import type { MatchResult } from './ui/runMatch';
import { mountSummary } from './ui/summary';
import type { SummaryHandle } from './ui/summary';
import { mountViewer } from './ui/viewer';

const root = document.getElementById('app');
let cleanup: (() => void) | null = null;

function freshSeed(previousSeed: number): number {
  const now = Date.now();
  return now === previousSeed ? now + 1 : now;
}

function resetStage(): void {
  cleanup?.();
  cleanup = null;
  if (root) root.replaceChildren();
}

function showDraft(): void {
  resetStage();
  if (!root) return;
  mountDraft(root, onDraftComplete);
}

function startMatch(
  seed: number,
  mode: Mode,
  userTeam: readonly PlayerCard[],
  aiTeam: readonly PlayerCard[],
): void {
  resetStage();
  if (!root) return;
  const result = runMatch(seed, mode, userTeam, aiTeam);
  const viewer = mountViewer(root, result);
  let summary: SummaryHandle | null = null;
  cleanup = () => {
    summary?.destroy();
    viewer.destroy();
  };
  viewer.onMatchEnd((finalResult: MatchResult) => {
    summary?.destroy();
    summary = mountSummary(root, finalResult, {
      onDraftAgain: () => showDraft(),
      onMainMenu: () => showDraft(),
      onNewSeed: () => {
        startMatch(freshSeed(finalResult.seed), finalResult.mode, finalResult.userTeam, finalResult.aiTeam);
      },
    });
  });
}

export function onDraftComplete(result: DraftResult): void {
  startMatch(result.seed, result.mode, result.userTeam, result.aiTeam);
}

showDraft();
