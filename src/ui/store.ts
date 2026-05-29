export type StoreState = {
  selectedMazeId: string;
  events: string[];
};

export function createStore() {
  const state: StoreState = {
    selectedMazeId: 'tiny',
    events: [],
  };

  const subs = new Set<() => void>();

  return {
    state,
    subscribe(fn: () => void) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    pushEvent(e: string) {
      state.events.push(e);
      for (const s of subs) s();
    },
    clearEvents() {
      state.events = [];
      for (const s of subs) s();
    },
    setSelectedMazeId(id: string) {
      state.selectedMazeId = id;
      for (const s of subs) s();
    },
  };
}
