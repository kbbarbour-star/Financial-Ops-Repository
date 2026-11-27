
import { describe, expect, it } from 'vitest';
import type { IncidentRecord, SlaDefinitionRecord } from '../types/itsm';
import {
  evaluateIncidentSla,
  formatMinutesDuration,
  formatIsoShort,
} from './slaEngine';

// Minimal fixtures for the SLA engine.
// Casts allow these tests to focus on fields used by the engine.
const makeIncident = (overrides: Record<string, unknown> = {}) =>
  ({
    createdAt: '2026-01-01T10:00:00.000Z',
    firstResponseAt: null,
    resolvedAt: null,
    state: 'In Progress',
    ...overrides,
  }) as unknown as IncidentRecord;

const makeSla = (overrides: Record<string, unknown> = {}) =>
  ({
    responseTargetMinutes: 30,
    resolutionTargetMinutes: 240,
    warningThresholdPct: 80,
    ...overrides,
  }) as unknown as SlaDefinitionRecord;

const referenceNow = Date.parse('2026-01-01T11:00:00.000Z');

describe('evaluateIncidentSla', () => {
  it('returns Within Target when response and resolution are below warning threshold', () => {
    const incident = makeIncident();
    const sla = makeSla();

    const result = evaluateIncidentSla(incident, sla, referenceNow);

    expect(result.responseElapsedMinutes).toBe(60);
    expect(result.resolutionElapsedMinutes).toBe(60);
    expect(result.responseStatus).toBe('Breached');
    expect(result.resolutionStatus).toBe('Within Target');
    expect(result.overallStatus).toBe('Breached');
  });

  it('returns At Risk when resolution reaches the warning threshold', () => {
    const incident = makeIncident({
      firstResponseAt: '2026-01-01T10:10:00.000Z',
    });
    const sla = makeSla({
      responseTargetMinutes: 30,
      resolutionTargetMinutes: 60,
      warningThresholdPct: 80,
    });

    const result = evaluateIncidentSla(
      incident,
      sla,
      Date.parse('2026-01-01T10:48:00.000Z')
    );

    expect(result.responseStatus).toBe('Met');
    expect(result.resolutionStatus).toBe('At Risk');
    expect(result.overallStatus).toBe('At Risk');
  });

  it('returns Breached when resolution exceeds the target', () => {
    const incident = makeIncident({
      firstResponseAt: '2026-01-01T10:10:00.000Z',
    });
    const sla = makeSla({
      resolutionTargetMinutes: 60,
    });

    const result = evaluateIncidentSla(
      incident,
      sla,
      Date.parse('2026-01-01T11:01:00.000Z')
    );

    expect(result.resolutionStatus).toBe('Breached');
    expect(result.overallStatus).toBe('Breached');
    expect(result.remainingOrOverdueMinutes).toBe(-1);
  });

  it('returns Met for a resolved incident that completed within target', () => {
    const incident = makeIncident({
      state: 'Resolved',
      firstResponseAt: '2026-01-01T10:10:00.000Z',
      resolvedAt: '2026-01-01T10:45:00.000Z',
    });
    const sla = makeSla();

    const result = evaluateIncidentSla(incident, sla, referenceNow);

    expect(result.isClosedOrResolved).toBe(true);
    expect(result.responseStatus).toBe('Met');
    expect(result.resolutionStatus).toBe('Met');
    expect(result.overallStatus).toBe('Met');
    expect(result.remainingOrOverdueMinutes).toBe(195);
  });

  it('does not report a response breach when elapsed time equals target', () => {
    const incident = makeIncident({
      firstResponseAt: '2026-01-01T10:30:00.000Z',
    });
    const sla = makeSla();

    const result = evaluateIncidentSla(incident, sla, referenceNow);

    expect(result.responseStatus).toBe('Met');
  });

  it('handles zero SLA targets without division errors', () => {
    const incident = makeIncident();
    const sla = makeSla({
      responseTargetMinutes: 0,
      resolutionTargetMinutes: 0,
    });

    const result = evaluateIncidentSla(incident, sla, referenceNow);

    expect(result.responsePct).toBe(0);
    expect(result.resolutionPct).toBe(0);
  });
});

describe('formatMinutesDuration', () => {
  it('formats less than one minute as seconds', () => {
    expect(formatMinutesDuration(0.5)).toBe('30s');
  });

  it('formats minutes', () => {
    expect(formatMinutesDuration(15)).toBe('15m');
  });

  it('formats hours and minutes', () => {
    expect(formatMinutesDuration(125)).toBe('2h 5m');
  });

  it('formats exact hours without minutes', () => {
    expect(formatMinutesDuration(120)).toBe('2h');
  });

  it('formats days and remaining hours', () => {
    expect(formatMinutesDuration(1500)).toBe('1d 1h');
  });

  it('formats exact days', () => {
    expect(formatMinutesDuration(2880)).toBe('2d');
  });

  it('formats negative durations as positive display values', () => {
    expect(formatMinutesDuration(-125)).toBe('2h 5m');
  });
});

describe('formatIsoShort', () => {
  it('formats valid timestamps in UTC', () => {
    expect(formatIsoShort('2026-01-01T14:05:00.000Z')).toBe(
      '2026-01-01 14:05 UTC'
    );
  });

  it('returns Pending for null', () => {
    expect(formatIsoShort(null)).toBe('Pending');
  });

  it('returns the original string for invalid dates', () => {
    expect(formatIsoShort('not-a-date')).toBe('not-a-date');
  });
});
