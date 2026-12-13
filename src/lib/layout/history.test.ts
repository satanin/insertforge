import { describe, expect, it } from 'vitest';
import { createHistory, recordHistory, redoHistory, undoHistory } from './history';
describe('immutable session history', () => {
  it('undoes and redoes complete documents without mutating earlier snapshots', () => {
    const start = createHistory({ regions: ['a'] });
    const next = recordHistory(start, { regions: ['b', 'c'] });
    expect(undoHistory(next).present).toEqual(start.present);
    expect(redoHistory(undoHistory(next)).present).toEqual(next.present);
    expect(start.past).toEqual([]);
    expect(undoHistory(start)).toBe(start);
    expect(redoHistory(start)).toBe(start);
  });
  it('clears redo on a new edit and bounds memory to 50 actions', () => {
    let history = createHistory(0);
    for (let i = 1; i <= 100; i++) history = recordHistory(history, i);
    expect(history.past).toHaveLength(50);
    history = recordHistory(undoHistory(history), 500);
    expect(history.future).toEqual([]);
    expect(history.present).toBe(500);
  });
});
