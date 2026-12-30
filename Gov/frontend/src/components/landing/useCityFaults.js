import { useCallback, useEffect, useState } from 'react';
import { prefersReducedMotion } from '../../utils/motion';

export const FAULTS = [
  { id: 'road', deptKey: 'dept_road', faultKey: 'fault_road' },
  { id: 'electricity', deptKey: 'dept_electricity', faultKey: 'fault_electricity' },
  { id: 'water', deptKey: 'dept_water', faultKey: 'fault_water' },
  { id: 'garbage', deptKey: 'dept_garbage', faultKey: 'fault_garbage' },
  { id: 'sewage', deptKey: 'dept_sewage', faultKey: 'fault_sewage' },
];

export const BROKEN = 0;
export const WORKING = 1;
export const FIXED = 2;

const TICK_MS = 1900;
const REST_TICKS = 2;

const start = { stages: FAULTS.map(() => BROKEN), focus: 0, rest: 0 };

function advance(state) {
  const working = state.stages.indexOf(WORKING);
  if (working !== -1) {
    return { ...state, stages: state.stages.map((s) => (s === WORKING ? FIXED : s)), focus: working };
  }
  const broken = state.stages.indexOf(BROKEN);
  if (broken !== -1) {
    return { ...state, stages: state.stages.map((s, i) => (i === broken ? WORKING : s)), focus: broken };
  }
  return state.rest >= REST_TICKS ? start : { ...state, rest: state.rest + 1 };
}

/** Walks each fault through broken, working and fixed, and starts over once the whole city works. */
export function useCityFaults(active) {
  const [state, setState] = useState(start);
  const hasWorking = state.stages.includes(WORKING);

  useEffect(() => {
    // With reduced motion nothing moves by itself, but a tapped fault still gets repaired
    if (!active || (prefersReducedMotion() && !hasWorking)) return undefined;
    const timer = setTimeout(() => setState(advance), TICK_MS);
    return () => clearTimeout(timer);
  }, [active, state, hasWorking]);

  const dispatchCrew = useCallback((index) => {
    setState((prev) =>
      prev.stages[index] === BROKEN
        ? { ...prev, stages: prev.stages.map((s, i) => (i === index ? WORKING : s)), focus: index }
        : { ...prev, focus: index }
    );
  }, []);

  return { ...state, dispatchCrew };
}
