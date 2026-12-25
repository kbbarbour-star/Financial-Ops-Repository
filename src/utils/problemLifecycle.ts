
import type { ProblemRecord, ProblemState } from '../types/itsm';

/**
 * Defines the permitted transitions between Problem Management states.
 */
export const PROBLEM_STATE_TRANSITIONS: Record<ProblemState, ProblemState[]> = {
    New: ['Under Review', 'Rejected'],
    'Under Review': ['Approved', 'Rejected'],
    Approved: ['Investigation'],
    Investigation: ['Root Cause Identified', 'Under Review'],
    'Root Cause Identified': ['Known Error', 'Fix in Progress'],
    'Known Error': ['Fix in Progress'],
    'Fix in Progress': ['Pending Validation'],
    'Pending Validation': ['Closed', 'Fix in Progress'],
    Closed: [],
    Rejected: ['Under Review'],
};
/**
 * Checks whether a problem can move to the requested state.
 */
export function canTransitionProblem(
    currentState: ProblemState,
    nextState: ProblemState,
): boolean {
    return PROBLEM_STATE_TRANSITIONS[currentState].includes(nextState);
}

/**
 * Checks whether required information exists before a transition.
 */
export function validateProblemTransition(
    problem: ProblemRecord,
    nextState: ProblemState,
): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!canTransitionProblem(problem.state, nextState)) {
        errors.push(
            `Transition from "${problem.state}" to "${nextState}" is not permitted.`,
        );

        return { valid: false, errors };
    }

    if (nextState === 'Known Error') {
        if (!problem.rootCause.trim()) {
            errors.push('A documented root cause is required.');
        }

        if (!problem.workaround.trim()) {
            errors.push('A documented workaround is required.');
        }
    }

    if (nextState === 'Fix in Progress' && !problem.permanentFix.trim()) {
        errors.push('A permanent fix must be documented before implementation.');
    }

    if (nextState === 'Pending Validation' && !problem.permanentFix.trim()) {
        errors.push('A permanent fix must be documented before validation.');
    }

    return {
        valid: errors.length === 0,
        errors,
    };
}
