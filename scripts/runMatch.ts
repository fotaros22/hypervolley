import { getPlayer } from '../src/data/players';
import type { PlayerCard } from '../src/data/players';
import { formatClock, MATCH_TICKS, simulateMatch } from '../src/sim/match';
import type { MatchEvent, SimPlayer } from '../src/sim/match';
import type { Team } from '../src/sim/court';

interface Args {
  seed: number;
  mode: string;
  user: string[];
  ai: string[];
}

function usage(): never {
  throw new Error('usage: tsx scripts/runMatch.ts --seed <n> --mode <1v2|2v2|3v3> --user <a,b> --ai <c,d>');
}

function parseArgs(argv: readonly string[]): Args {
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    const value = argv[i + 1];
    if (!key?.startsWith('--') || value === undefined) usage();
    flags.set(key.slice(2), value);
  }
  const seedRaw = flags.get('seed');
  const mode = flags.get('mode');
  const user = flags.get('user');
  const ai = flags.get('ai');
  if (seedRaw === undefined || !mode || !user || !ai) usage();
  const seed = Number(seedRaw);
  if (!Number.isInteger(seed)) usage();
  const ids = (s: string) => s.split(',').map((v) => v.trim()).filter(Boolean);
  const parsed: Args = { seed, mode, user: ids(user), ai: ids(ai) };
  const sizes = mode.split('v').map(Number);
  if (sizes.length !== 2 || sizes[0] !== parsed.user.length || sizes[1] !== parsed.ai.length) usage();
  return parsed;
}

function load(ids: readonly string[]): PlayerCard[] {
  return ids.map((id) => getPlayer(id.toLowerCase()));
}

function eventExtra(event: MatchEvent): string {
  if (event.perkId) return event.perkId;
  if (!event.pos) return '';
  const { x, y, z } = event.pos;
  return `(${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`;
}

function formatEvent(event: MatchEvent): string {
  const clock = formatClock(event.tick);
  const player = event.playerId ?? '-';
  const extra = eventExtra(event);
  return `[${clock}] ${event.type.padEnd(17)} ${event.team.padEnd(4)}  ${player.padEnd(13)} ${extra}`.trimEnd();
}

function performerScore(p: SimPlayer): number {
  return p.goals * 10 + p.saves * 2 + p.shots * 0.2 + p.passes * 0.3 + p.touches * 0.1;
}

function topPerformer(players: readonly SimPlayer[]): SimPlayer {
  let best = players[0];
  for (const p of players) if (performerScore(p) > performerScore(best)) best = p;
  return best;
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const teams: Record<Team, PlayerCard[]> = { user: load(args.user), ai: load(args.ai) };
  const state = simulateMatch({ seed: args.seed, teams });
  for (const event of state.events) console.log(formatEvent(event));
  console.log(`MATCH_END user ${state.score.user} - ${state.score.ai} ai`);
  const top = topPerformer(state.players);
  console.log(
    `TOP_PERFORMER ${top.card.id} (${top.team}) goals=${top.goals} shots=${top.shots} saves=${top.saves} passes=${top.passes} touches=${top.touches}`,
  );
  if (state.tick !== MATCH_TICKS) throw new Error(`match ended at unexpected tick ${state.tick}`);
}

main();
