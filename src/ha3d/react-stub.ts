// La card non usa React: `derived.ts` importa solo useMemo per il planner. Questo segnaposto lo tiene fuori dal file della card.
export const useMemo = <T>(f: () => T): T => f();
