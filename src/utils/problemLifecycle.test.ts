
import { describe, expect, it } from 'vitest';
import {
    canTransitionProblem,
    validateProblemTransition,
} from './problemLifecycle';
import type { ProblemRecord } from '../types/itsm';

const sampleProblem: ProblemRecord = {
    problemId: 'PRB-TEST-001',
    shortDescription: 'Test problem',
    description: 'Problem lifecycle test record',
    priority: 'P2',
    state: 'Investigation',
    detectionMethod: 'Manual Identification',
    serviceId: 'SVC-309',
    assignmentGroupId: 'GRP-210',
    assignedToUserId: 'USR-110',
    relatedIncidentIds: ['FIN-INC-2001'],
    rootCause: '',
    workaround: '',
    permanentFix: '',
    createdAt: '2026-11-14T15:00:00Z',
    updatedAt: '2026-11-14T15:00:00Z',
    createdByUserId: 'USR-101',
};

describe('Problem lifecycle transitions', () => {
    it('allows Investigation to transition to Root Cause Identified', () => {
        expect(
            canTransitionProblem('Investigation', 'Root Cause Identified'),
        ).toBe(true);
    });

    it('prevents Investigation from transitioning directly to Closed', () => {
        expect(
            canTransitionProblem('Investigation', 'Closed'),
        ).toBe(false);
    });

    it('prevents a Closed problem from transitioning to another state', () => {
        expect(
            canTransitionProblem('Closed', 'Investigation'),
        ).toBe(false);
    });

    it('requires a root cause before Known Error', () => {
        const result = validateProblemTransition(
            { ...sampleProblem, state: 'Root Cause Identified' },
            'Known Error',
        );

        expect(result.valid).toBe(false);
        expect(result.errors).toContain(
            'A documented root cause is required.',
        );
    });

    it('requires a workaround before Known Error', () => {
        const result = validateProblemTransition(
            {
                ...sampleProblem,
                state: 'Root Cause Identified',
                rootCause: 'Database connection pool exhaustion',
            },
            'Known Error',
        );

        expect(result.valid).toBe(false);
        expect(result.errors).toContain(
            'A documented workaround is required.',
        );
    });

    it('allows Known Error when root cause and workaround exist', () => {
        const result = validateProblemTransition(
            {
                ...sampleProblem,
                state: 'Root Cause Identified',
                rootCause: 'Database connection pool exhaustion',
                workaround: 'Restart affected connection pool',
            },
            'Known Error',
        );

        expect(result.valid).toBe(true);
        expect(result.errors).toHaveLength(0);
    });

    it('requires a permanent fix before Pending Validation', () => {
        const result = validateProblemTransition(
            { ...sampleProblem, state: 'Fix in Progress' },
            'Pending Validation',
        );

        expect(result.valid).toBe(false);
        expect(result.errors).toContain(
            'A permanent fix must be documented before validation.',
        );
    });

    it('allows a problem to return to Fix in Progress after failed validation', () => {
        expect(
            canTransitionProblem('Pending Validation', 'Fix in Progress'),
        ).toBe(true);
    });
});
