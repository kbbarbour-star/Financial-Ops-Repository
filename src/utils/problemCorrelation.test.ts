
import { describe, expect, it } from 'vitest';
import type { IncidentRecord } from '../types/itsm';
import { detectRecurringServiceIncidents } from './problemCorrelation';

const createIncident = (
    incidentId: string,
    serviceId: string,
    createdAt: string,
    priority: IncidentRecord['priority'] = 'P3',
): IncidentRecord => ({
    incidentId,
    title: `Test incident ${incidentId}`,
    description: 'Test incident for correlation.',
    category: 'Application',
    impact: 'High',
    urgency: 'High',
    priority,
    state: 'Resolved',
    channel: 'Monitoring Alert',
    serviceId,
    assignmentGroupId: 'GRP-001',
    assignedToUserId: 'USR-001',
    slaId: 'SLA-001',
    kbReferenceId: 'KB-001',
    createdAt,
    firstResponseAt: null,
    resolvedAt: null,
    resolutionSummary: 'Test resolution',
});

const referenceTime = '2026-11-14T14:50:00Z';

describe('detectRecurringServiceIncidents', () => {
    it('detects two incidents affecting the same service', () => {
        const incidents = [
            createIncident('INC-001', 'SVC-001', '2026-11-12T10:00:00Z'),
            createIncident('INC-002', 'SVC-001', '2026-11-13T10:00:00Z'),
        ];

        const results = detectRecurringServiceIncidents(incidents, {
            referenceTime,
            minimumIncidents: 2,
        });

        expect(results).toHaveLength(1);
        expect(results[0].incidentCount).toBe(2);
        expect(results[0].serviceId).toBe('SVC-001');
        expect(results[0].correlationType).toBe('Same Service');
    });

    it('does not correlate incidents affecting different unrelated services', () => {
        const incidents = [
            createIncident('INC-001', 'SVC-301', '2026-11-12T10:00:00Z'),
            createIncident('INC-002', 'SVC-303', '2026-11-13T10:00:00Z'),
        ];

        const results = detectRecurringServiceIncidents(incidents, {
            referenceTime,
        });

        expect(results).toHaveLength(0);
    });

    it('excludes incidents outside the seven-day window', () => {
        const incidents = [
            createIncident('INC-001', 'SVC-001', '2026-11-06T10:00:00Z'),
            createIncident('INC-002', 'SVC-001', '2026-11-13T10:00:00Z'),
        ];

        const results = detectRecurringServiceIncidents(incidents, {
            referenceTime,
        });

        expect(results).toHaveLength(0);
    });

    it('identifies the highest priority in a correlated group', () => {
        const incidents = [
            createIncident('INC-001', 'SVC-001', '2026-11-12T10:00:00Z', 'P3'),
            createIncident('INC-002', 'SVC-001', '2026-11-13T10:00:00Z', 'P1'),
        ];

        const results = detectRecurringServiceIncidents(incidents, {
            referenceTime,
        });

        expect(results[0].highestPriority).toBe('P1');
    });

    it('rejects an invalid reference time', () => {
        expect(() =>
            detectRecurringServiceIncidents([], {
                referenceTime: 'not-a-date',
            }),
        ).toThrow('A valid reference time must be provided.');
    });

    it('rejects a minimum incident threshold below two', () => {
        expect(() =>
            detectRecurringServiceIncidents([], {
                referenceTime,
                minimumIncidents: 1,
            }),
        ).toThrow(
            'Window hours must be positive and minimum incidents must be at least 2.',
        );
    });

    it('detects incidents across different services sharing an upstream dependency', () => {
        const incidents = [
            createIncident('INC-101', 'SVC-312', '2026-11-12T10:00:00Z', 'P2'),
            createIncident('INC-102', 'SVC-324', '2026-11-13T10:00:00Z', 'P1'),
        ];

        const results = detectRecurringServiceIncidents(incidents, {
            referenceTime,
        });

        const sharedDependencyCandidate = results.find(
            (candidate) => candidate.correlationType === 'Shared Dependency',
        );

        expect(sharedDependencyCandidate).toBeDefined();
        expect(sharedDependencyCandidate?.serviceId).toBe('SVC-313');
        expect(sharedDependencyCandidate?.incidentIds).toEqual([
            'INC-101',
            'INC-102',
        ]);
        expect(sharedDependencyCandidate?.highestPriority).toBe('P1');
    });

    it('does not create a shared-dependency candidate for incidents on only one dependent service', () => {
        const incidents = [
            createIncident('INC-103', 'SVC-312', '2026-11-12T10:00:00Z'),
            createIncident('INC-104', 'SVC-312', '2026-11-13T10:00:00Z'),
        ];

        const results = detectRecurringServiceIncidents(incidents, {
            referenceTime,
        });

        expect(
            results.some(
                (candidate) => candidate.correlationType === 'Shared Dependency',
            ),
        ).toBe(false);
    });

    it('does not correlate services that do not share a configured dependency', () => {
        const incidents = [
            createIncident('INC-105', 'SVC-312', '2026-11-12T10:00:00Z'),
            createIncident('INC-106', 'SVC-303', '2026-11-13T10:00:00Z'),
        ];

        const results = detectRecurringServiceIncidents(incidents, {
            referenceTime,
        });

        expect(
            results.some(
                (candidate) => candidate.correlationType === 'Shared Dependency',
            ),
        ).toBe(false);
    });
});
