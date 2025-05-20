export enum PriorityLevel {
  LOW,
  NORMAL,
  HIGH,
}

export type StateToPriorityLevels<TState> = {
  [K in keyof TState]?: StateToPriorityLevels<TState[K]> | PriorityLevel;
};
