import { getPlayer } from './data/players';
import type { PlayerCard } from './data/players';
import type { DraftResult, Mode } from './draft/aiPick';
import { mountDraft } from './ui/draft';
import { mountJoin, mountMatchmakingP1 } from './ui/matchmakingUi';
import type { MatchReady } from './ui/matchmakingUi';
import { hasJoinParam, parseJoinCode } from './ui/matchmaking';
import { runMatch } from './ui/runMatch';
import type { MatchResult, TeamLabels } from './ui/runMatch';
import { mountSummary } from './ui/summary';
import type { SummaryHandle } from './ui/summary';
import { mountToolbar } from './ui/toolbar';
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
  const onMatchmaking = (mode: Mode, seed: number): void => {
    resetStage();
    if (!root) return;
    cleanup = mountMatchmakingP1(root, mode, seed, {
      onBack: showDraft,
      onMatchReady: startPvpMatch,
    });
  };
  mountDraft(root, onDraftComplete, { onMatchmaking, onJoin: showJoin });
}

function startPvpMatch(match: MatchReady): void {
  startMatch(match.seed, match.mode, match.p1.map(getPlayer), match.p2.map(getPlayer), {
    user: 'P1',
    ai: 'P2',
  });
}

function showJoin(code: string | null): void {
  resetStage();
  if (!root) return;
  cleanup = mountJoin(root, code, {
    onBack: showDraft,
    onMatchReady: startPvpMatch,
  });
}

function startMatch(
  seed: number,
  mode: Mode,
  userTeam: readonly PlayerCard[],
  aiTeam: readonly PlayerCard[],
  labels?: TeamLabels,
): void {
  resetStage();
  if (!root) return;
  const result = runMatch(seed, mode, userTeam, aiTeam, labels);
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
        startMatch(
          freshSeed(finalResult.seed),
          finalResult.mode,
          finalResult.userTeam,
          finalResult.aiTeam,
          labels,
        );
      },
    });
  });
}

export function onDraftComplete(result: DraftResult): void {
  startMatch(result.seed, result.mode, result.userTeam, result.aiTeam);
}

mountToolbar();
const joinCode = parseJoinCode(window.location.search, window.location.hash);
if (hasJoinParam(window.location.search, window.location.hash)) showJoin(joinCode);
else showDraft();
