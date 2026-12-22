export type Team = 'user' | 'ai';

export const COURT_WIDTH = 12;
export const COURT_HEIGHT = 7;
export const HALF_X = 6;

export const ATTACK_X: Record<Team, number> = { user: 12, ai: 0 };
export const RESET_X: Record<Team, number> = { user: 2, ai: 10 };

export const GOAL_Y_MIN = -1.2;
export const GOAL_Y_MAX = 1.2;
export const GOAL_Z_MIN = 1.0;
export const GOAL_Z_MAX = 2.2;

export const OOB_Y = 3.5;
export const OOB_X_MIN = 0;
export const OOB_X_MAX = 12;

export function opponent(team: Team): Team {
  return team === 'user' ? 'ai' : 'user';
}

export function halfOf(x: number): Team {
  return x < HALF_X ? 'user' : 'ai';
}
