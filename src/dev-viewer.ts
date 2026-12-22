import { getPlayer } from './data/players';
import { runMatch } from './ui/runMatch';
import { mountViewer } from './ui/viewer';

const root = document.getElementById('viewer-root');
if (root) {
  const userTeam = ['fotaros', 'ggnez'].map((id) => getPlayer(id));
  const aiTeam = ['bekar', 'tasos'].map((id) => getPlayer(id));
  const result = runMatch(42, '2v2', userTeam, aiTeam);
  const viewer = mountViewer(root, result);
  viewer.onMatchEnd((finalResult) => {
    console.log('MATCH_END', finalResult.score);
  });
}
