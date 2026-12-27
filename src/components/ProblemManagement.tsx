import {
    PROBLEM_ACTIVITY_RECORDS,
    PROBLEM_KNOWN_ERRORS,
} from '../data/problems';
import {
    canTransitionProblem,
    validateProblemTransition,
    PROBLEM_STATE_TRANSITIONS,
} from '../utils/problemLifecycle';
import type {
    ProblemState,
    ProblemRecord,
    ProblemActivityRecord,
    ProblemKnownErrorRecord,
} from '../types/itsm';
import { INCIDENTS_RECORDS, REFERENCE_CLOCK_ISO } from '../data/incidentsAndActivity';
import { SERVICES_RECORDS } from '../data/services';
import { PROBLEMS_RECORDS } from '../data/problems';
import { USERS_RECORDS, ASSIGNMENT_GROUPS } from '../data/usersAndGroups';
import { detectRecurringServiceIncidents } from '../utils/problemCorrelation';

import { useEffect, useState } from 'react';
import {
    Activity,
    AlertTriangle,
    BookOpen,
    BrainCircuit,
    LayoutDashboard,
    Network,
} from 'lucide-react';

type ProblemView =
    | 'Dashboard'
    | 'Problem Records'
    | 'Incident Correlation'
    | 'AI-Assisted RCA'
    | 'Known Errors';

const VIEWS: Array<{
    id: ProblemView;
    description: string;
    icon: typeof LayoutDashboard;
}> = [
        {
            id: 'Dashboard',
            description: 'Monitor problem trends and investigation activity.',
            icon: LayoutDashboard,
        },
        {
            id: 'Problem Records',
            description: 'Review and manage identified problems.',
            icon: AlertTriangle,
        },
        {
            id: 'Incident Correlation',
            description: 'Identify recurring incidents and potential patterns.',
            icon: Network,
        },
        {
            id: 'AI-Assisted RCA',
            description: 'Evaluate evidence-based root-cause hypotheses.',
            icon: BrainCircuit,
        },
        {
            id: 'Known Errors',
            description: 'Track known errors, workarounds, and permanent fixes.',
            icon: BookOpen,
        },
    ];

    export function ProblemManagement() {
        
    const [activeView, setActiveView] = useState<ProblemView>('Dashboard');
    const [selectedProblemId, setSelectedProblemId] = useState<string | null>(null);
   const [problems, setProblems] = useState<ProblemRecord[]>(() => {
        try {
    const savedProblems = localStorage.getItem('meridian-problem-records');
        return savedProblems ? JSON.parse(savedProblems) : PROBLEMS_RECORDS;
    }   catch {
        return PROBLEMS_RECORDS;
    }
});
    const [nextProblemState, setNextProblemState] = useState<ProblemState | ''>('');
    const [reopeningReason, setReopeningReason] = useState('');
    const [transitionError, setTransitionError] = useState<string[]>([]);
    const [problemActivities, setProblemActivities] = useState<ProblemActivityRecord[]>(() => {
    try {
    const savedActivities = localStorage.getItem('meridian-problem-activities');
        return savedActivities ? JSON.parse(savedActivities) : PROBLEM_ACTIVITY_RECORDS;
    } catch {
        return PROBLEM_ACTIVITY_RECORDS;
    }
});
    const [knownErrors, setKnownErrors] = useState<ProblemKnownErrorRecord[]>(() => {
    try {
        const savedKnownErrors = localStorage.getItem('meridian-known-errors');
        return savedKnownErrors ? JSON.parse(savedKnownErrors) : PROBLEM_KNOWN_ERRORS;
    } catch {
        return PROBLEM_KNOWN_ERRORS;
    }
});
    const [selectedKnownErrorProblemId, setSelectedKnownErrorProblemId] = useState('');
    const [knownErrorDescription, setKnownErrorDescription] = useState('');
    const [knownErrorPermanentFix, setKnownErrorPermanentFix] = useState('');
    const [knownErrorFormError, setKnownErrorFormError] = useState('');
    const [investigationNote, setInvestigationNote] = useState('');
    const [rootCauseDraft, setRootCauseDraft] = useState('');
    const [workaroundDraft, setWorkaroundDraft] = useState('');
    const problemCandidates = detectRecurringServiceIncidents(
        INCIDENTS_RECORDS,
        {
            referenceTime: REFERENCE_CLOCK_ISO,
            windowHours: 168,
            minimumIncidents: 2,
        },
    );

   const handleProblemTransition = () => {
    if (!selectedProblem || !nextProblemState) {
        return;
    }
    if (
    selectedProblem.state === 'Rejected' &&
    nextProblemState === 'Under Review' &&
    !reopeningReason.trim()
) {
    setTransitionError([
        'A reason is required to reopen a rejected problem.',
    ]);
    return;
}
    const validation = validateProblemTransition(
        selectedProblem,
        nextProblemState,
    );

    if (!validation.valid) {
        setTransitionError(validation.errors);
        return;
    }

    const previousState = selectedProblem.state;
    const newState = nextProblemState;
    const timestamp = new Date().toISOString();

    setProblems((currentProblems) =>
        currentProblems.map((problem) =>
            problem.problemId === selectedProblem.problemId
                ? {
                    ...problem,
                    state: newState,
                    updatedAt: timestamp,
                }
                : problem,
        ),
    );

    const activity: ProblemActivityRecord = {
        activityId: `PA-${Date.now()}`,
        problemId: selectedProblem.problemId,
        timestamp,
        actorUserId: 'USR-101',
        activityType: 'Status Change',
        fieldChanged: 'state',
        previousValue: previousState,
        newValue: newState,
        notes:
            previousState === 'Rejected' && newState === 'Under Review'
                ? `Problem reopened. Reason: ${reopeningReason.trim()}`
             : `Problem state changed from ${previousState} to ${newState}.`,
    };

    setProblemActivities((currentActivities) => [
        activity,
        ...currentActivities,
    ]);

    setTransitionError([]);
    setNextProblemState('');
    setReopeningReason('');
};
   const handleAddInvestigationNote = () => {
    if (!selectedProblem || !investigationNote.trim()) {
        return;
    }

    const timestamp = new Date().toISOString();
    const note = investigationNote.trim();

    const activity: ProblemActivityRecord = {
        activityId: `PA-${Date.now()}`,
        problemId: selectedProblem.problemId,
        timestamp,
        actorUserId: 'USR-101',
        activityType: 'Investigation Note',
        fieldChanged: 'investigationNote',
        previousValue: '',
        newValue: note,
        notes: note,
    };

    setProblemActivities((currentActivities) => [
        activity,
        ...currentActivities,
    ]);

    setInvestigationNote('');
};
const handleSaveWorkaround = () => {
    if (!selectedProblem || !workaroundDraft.trim()) {
        return;
    }

    const newWorkaround = workaroundDraft.trim();

    if (newWorkaround === selectedProblem.workaround) {
        return;
    }

    const timestamp = new Date().toISOString();

    setProblems((currentProblems) =>
        currentProblems.map((problem) =>
            problem.problemId === selectedProblem.problemId
                ? {
                      ...problem,
                      workaround: newWorkaround,
                      updatedAt: timestamp,
                  }
                : problem,
        ),
    );

    const activity: ProblemActivityRecord = {
        activityId: `PA-${Date.now()}`,
        problemId: selectedProblem.problemId,
        timestamp,
        actorUserId: 'USR-101',
        activityType: 'Workaround Updated',
        fieldChanged: 'workaround',
        previousValue: selectedProblem.workaround,
        newValue: newWorkaround,
        notes: 'Workaround documentation updated.',
    };

    setProblemActivities((currentActivities) => [
        activity,
        ...currentActivities,
    ]);
};
const handleSaveRootCause = () => {
    if (!selectedProblem || !rootCauseDraft.trim()) {
        return;
    }

    const newRootCause = rootCauseDraft.trim();

    if (newRootCause === selectedProblem.rootCause) {
        return;
    }

    const timestamp = new Date().toISOString();

    setProblems((currentProblems) =>
        currentProblems.map((problem) =>
            problem.problemId === selectedProblem.problemId
                ? {
                      ...problem,
                      rootCause: newRootCause,
                      updatedAt: timestamp,
                  }
                : problem,
        ),
    );

    const activity: ProblemActivityRecord = {
        activityId: `PA-${Date.now()}`,
        problemId: selectedProblem.problemId,
        timestamp,
        actorUserId: 'USR-101',
        activityType: 'Root Cause Updated',
        fieldChanged: 'rootCause',
        previousValue: selectedProblem.rootCause,
        newValue: newRootCause,
        notes: 'Root cause documentation updated.',
    };

    setProblemActivities((currentActivities) => [
        activity,
        ...currentActivities,
    ]);
};
   const handleCreateKnownError = () => {
    const sourceProblem = problems.find(
        (problem) => problem.problemId === selectedKnownErrorProblemId,
    );

    if (!sourceProblem) {
        setKnownErrorFormError('Select a valid Problem record.');
        return;
    }

    if (
        sourceProblem.state !== 'Known Error' ||
        !sourceProblem.rootCause?.trim() ||
        !sourceProblem.workaround?.trim()
    ) {
        setKnownErrorFormError(
            'The Problem must be in Known Error state with a documented root cause and workaround.',
        );
        return;
    }

    if (
        knownErrors.some(
            (knownError) => knownError.problemId === sourceProblem.problemId,
        )
    ) {
        setKnownErrorFormError(
            'A Known Error record already exists for this Problem.',
        );
        return;
    }

    if (!knownErrorDescription.trim()) {
        setKnownErrorFormError('Enter a Known Error description.');
        return;
    }

    const timestamp = new Date().toISOString();
    const knownErrorId = `KE-${Date.now()}`;

    const newKnownError: ProblemKnownErrorRecord = {
        knownErrorId,
        problemId: sourceProblem.problemId,
        description: knownErrorDescription.trim(),
        workaround: sourceProblem.workaround,
        permanentFix: knownErrorPermanentFix.trim(),
        status: 'Active',
        createdAt: timestamp,
        updatedAt: timestamp,
    };

    setKnownErrors((current) => [newKnownError, ...current]);

    const activity: ProblemActivityRecord = {
        activityId: `PA-${Date.now()}`,
        problemId: sourceProblem.problemId,
        timestamp,
        actorUserId: 'USR-101',
        activityType: 'Audit Note',
        fieldChanged: 'knownError',
        previousValue: '',
        newValue: knownErrorId,
        notes: `Known Error ${knownErrorId} created.`,
    };

    setProblemActivities((current) => [activity, ...current]);

    setSelectedKnownErrorProblemId('');
    setKnownErrorDescription('');
    setKnownErrorPermanentFix('');
    setKnownErrorFormError('');
};
const handleKnownErrorStatusChange = (
    knownErrorId: string,
    newStatus: ProblemKnownErrorRecord['status'],
) => {
    const knownError = knownErrors.find(
        (record) => record.knownErrorId === knownErrorId,
    );

    if (!knownError || knownError.status === newStatus) {
        return;
    }

    const allowedTransitions: Record<
        ProblemKnownErrorRecord['status'],
        ProblemKnownErrorRecord['status'][]
    > = {
        Active: ['Fix in Progress'],
        'Fix in Progress': ['Resolved'],
        Resolved: [],
    };

    if (!allowedTransitions[knownError.status].includes(newStatus)) {
        return;
    }

    const timestamp = new Date().toISOString();

    setKnownErrors((current) =>
        current.map((record) =>
            record.knownErrorId === knownErrorId
                ? {
                      ...record,
                      status: newStatus,
                      updatedAt: timestamp,
                  }
                : record,
        ),
    );

    const activity: ProblemActivityRecord = {
        activityId: `PA-${Date.now()}`,
        problemId: knownError.problemId,
        timestamp,
        actorUserId: 'USR-101',
        activityType: 'Audit Note',
        fieldChanged: 'knownErrorStatus',
        previousValue: knownError.status,
        newValue: newStatus,
        notes: `Known Error ${knownErrorId} status changed from ${knownError.status} to ${newStatus}.`,
    };

    setProblemActivities((current) => [activity, ...current]);
};
    const selectedView = VIEWS.find((view) => view.id === activeView)!;
    const selectedProblem = problems.find(
    (problem) => problem.problemId === selectedProblemId,
    );
    useEffect(() => {
    setRootCauseDraft(selectedProblem?.rootCause ?? '');
}, [selectedProblemId, selectedProblem?.rootCause]);
useEffect(() => {
        localStorage.setItem(
        'meridian-problem-records',
        JSON.stringify(problems),
    );
}, [problems]);
useEffect(() => {
    localStorage.setItem(
        'meridian-known-errors',
        JSON.stringify(knownErrors),
    );
}, [knownErrors]);
useEffect(() => {
    localStorage.setItem(
        'meridian-problem-activities',
        JSON.stringify(problemActivities),
    );
}, [problemActivities]);
    const getServiceName = (serviceId: string) =>
        SERVICES_RECORDS.find((service) => service.serviceId === serviceId)
            ?.serviceName ?? serviceId;

    const sharedDependencyCount = problemCandidates.filter(
        (candidate) => candidate.correlationType === 'Shared Dependency',
    ).length;

    const sameServiceCount = problemCandidates.filter(
        (candidate) => candidate.correlationType === 'Same Service',
    ).length;

    return (
        <section className="space-y-5">
            <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
                    Problem Management
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                    Proactive problem identification, investigation, and root-cause analysis.
                </p>
            </div>

            <nav
                aria-label="Problem Management navigation"
                className="flex flex-wrap gap-2"
            >
                {VIEWS.map((view) => {
                    const Icon = view.icon;
                    const isActive = activeView === view.id;

                    return (
                        <button
                            key={view.id}
                            type="button"
                            onClick={() => setActiveView(view.id)}
                            aria-current={isActive ? 'page' : undefined}
                            className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${isActive
                                    ? 'border-blue-200 bg-blue-50 text-blue-800'
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                        >
                            <Icon className="h-4 w-4" />
                            {view.id}
                        </button>
                    );
                })}
            </nav>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="mb-5">
                    <h2 className="text-lg font-semibold text-slate-900">
                        {selectedView.id}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                        {selectedView.description}
                    </p>
                </div>

               {activeView === 'Dashboard' ? (
    <div className="mt-6 space-y-6">
        {/* Operational KPI cards */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
                {
                    label: 'Open Problems',
                    value: problems.filter(
                        (problem) =>
                            problem.state !== 'Closed' &&
                            problem.state !== 'Rejected',
                    ).length,
                    color: 'text-blue-700',
                },
                {
                    label: 'Under Review',
                    value: problems.filter(
                        (problem) => problem.state === 'Under Review',
                    ).length,
                    color: 'text-amber-700',
                },
                {
                    label: 'Active Known Errors',
                    value: knownErrors.filter(
                        (error) => error.status !== 'Resolved',
                    ).length,
                    color: 'text-purple-700',
                },
                {
                    label: 'Validation Backlog',
                    value: problems.filter(
                        (problem) => problem.state === 'Pending Validation',
                    ).length,
                    color: 'text-emerald-700',
                },
            ].map((metric) => (
                <div
                    key={metric.label}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                >
                    <p className="text-sm font-medium text-slate-600">
                        {metric.label}
                    </p>
                    <p className={`mt-2 text-3xl font-bold ${metric.color}`}>
                        {metric.value}
                    </p>
                </div>
            ))}
        </div>

        {/* Priority and lifecycle distribution */}
        <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">
                    Problems by Priority
                </h3>

                <div className="mt-4 space-y-3">
                    {(['P1', 'P2', 'P3', 'P4'] as const).map((priority) => {
                        const count = problems.filter(
                            (problem) => problem.priority === priority,
                        ).length;

                        return (
                            <div key={priority}>
                                <div className="flex justify-between text-sm">
                                    <span className="font-medium text-slate-700">
                                        {priority}
                                    </span>
                                    <span className="text-slate-600">
                                        {count}
                                    </span>
                                </div>
                                <div className="mt-1 h-2 rounded-full bg-slate-100">
                                    <div
                                        className="h-2 rounded-full bg-blue-600"
                                        style={{
                                            width: `${
                                                problems.length > 0
                                                    ? (count / problems.length) * 100
                                                    : 0
                                            }%`,
                                        }}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">
                    Problems by Lifecycle State
                </h3>

                <div className="mt-4 space-y-2">
                    {PROBLEM_STATE_TRANSITIONS &&
                        Object.keys(PROBLEM_STATE_TRANSITIONS).map((state) => {
                            const count = problems.filter(
                                (problem) => problem.state === state,
                            ).length;

                            return (
                                <div
                                    key={state}
                                    className="flex items-center justify-between border-b border-slate-100 py-2 text-sm"
                                >
                                    <span className="text-slate-700">
                                        {state}
                                    </span>
                                    <span className="font-semibold text-slate-900">
                                        {count}
                                    </span>
                                </div>
                            );
                        })}
                </div>
            </div>
        </div>

        {/* Investigation aging and correlation */}
        <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">
                    Aging Investigations
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                    Investigations open for seven or more calendar days.
                    This is an informational threshold, not an SLA.
                </p>

                <div className="mt-4 space-y-3">
                    {problems.filter((problem) => {
                        const ageInDays =
                            (Date.now() - new Date(problem.createdAt).getTime()) /
                            (1000 * 60 * 60 * 24);

                        return (
                            problem.state === 'Investigation' &&
                            ageInDays >= 7
                        );
                    }).length === 0 ? (
                        <p className="text-sm text-slate-500">
                            No investigations currently meet this aging threshold.
                        </p>
                    ) : (
                        problems
                            .filter((problem) => {
                                const ageInDays =
                                    (Date.now() -
                                        new Date(problem.createdAt).getTime()) /
                                    (1000 * 60 * 60 * 24);

                                return (
                                    problem.state === 'Investigation' &&
                                    ageInDays >= 7
                                );
                            })
                            .map((problem) => (
                                <div
                                    key={problem.problemId}
                                    className="rounded-md bg-slate-50 p-3"
                                >
                                    <div className="flex justify-between gap-2">
                                        <span className="text-sm font-semibold text-slate-800">
                                            {problem.problemId}
                                        </span>
                                        <span className="text-xs font-medium text-amber-700">
                                            {Math.floor(
                                                (Date.now() -
                                                    new Date(problem.createdAt).getTime()) /
                                                    (1000 * 60 * 60 * 24),
                                            )} days
                                        </span>
                                    </div>
                                    <p className="mt-1 text-sm text-slate-600">
                                        {problem.shortDescription}
                                    </p>
                                </div>
                            ))
                    )}
                </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">
                    Incident Correlation
                </h3>
                <p className="mt-2 text-3xl font-bold text-blue-700">
                    {problemCandidates.length}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                    Potential recurring incident patterns identified.
                </p>
                <p className="mt-3 text-xs text-slate-500">
                    Correlation results are investigation candidates,
                    not confirmed root causes.
                </p>
            </div>
        </div>

        {/* Reporting availability */}
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
            <h3 className="font-semibold text-slate-800">
                Post-Fix Trend Reporting
            </h3>
            <p className="mt-1 text-sm text-slate-600">
                Not yet available. The prototype does not currently capture
                sufficient linked post-fix incident outcome data to calculate
                recurrence reduction or fix effectiveness.
            </p>
        </div>
    </div>
) : activeView === 'Incident Correlation' ? (
                    <div className="mt-6 space-y-3">
                        {problemCandidates.length === 0 ? (
                            <p className="rounded-md border border-slate-200 p-4 text-sm text-slate-600">
                                No recurring incident patterns were identified.
                            </p>
                        ) : (
                            problemCandidates.map((candidate) => {
                                const isSharedDependency =
                                    candidate.correlationType === 'Shared Dependency';

                                return (
                                    <div
                                        key={`${candidate.correlationType}-${candidate.serviceId}`}
                                        className="rounded-md border border-slate-200 p-4"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">
                                                {candidate.correlationType}
                                            </span>
                                            <span className="text-xs font-medium text-slate-600">
                                                Highest priority: {candidate.highestPriority}
                                            </span>
                                        </div>

                                        <h3 className="mt-3 font-medium text-slate-900">
                                            {isSharedDependency
                                                ? 'Shared upstream dependency'
                                                : 'Recurring incidents affecting service'}
                                        </h3>

                                        <p className="mt-1 text-sm text-slate-700">
                                            {getServiceName(candidate.serviceId)}
                                            <span className="ml-2 text-xs text-slate-500">
                                                ({candidate.serviceId})
                                            </span>
                                        </p>

                                        {isSharedDependency && (
                                            <div className="mt-3 rounded-md bg-slate-50 p-3">
                                                <p className="text-xs font-medium text-slate-700">
                                                    Dependency relationship
                                                </p>
                                                <p className="mt-1 text-xs text-slate-600">
                                                    {candidate.sharedDependencyName}
                                                </p>
                                            </div>
                                        )}

                                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                            <div>
                                                <p className="text-xs text-slate-500">
                                                    Related incidents
                                                </p>
                                                <p className="text-sm font-medium text-slate-800">
                                                    {candidate.incidentCount}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-slate-500">
                                                    Analysis period
                                                </p>
                                                <p className="text-sm text-slate-800">
                                                    {new Date(candidate.earliestIncidentAt).toLocaleDateString()}
                                                    {' – '}
                                                    {new Date(candidate.latestIncidentAt).toLocaleDateString()}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="mt-3">
                                            <p className="text-xs font-medium text-slate-500">
                                                Detection rationale
                                            </p>
                                            <p className="mt-1 text-sm text-slate-600">
                                                {candidate.reason}
                                            </p>
                                        </div>

                                        <div className="mt-3 border-t border-slate-100 pt-3">
                                            <p className="text-xs font-medium text-slate-500">
                                                Related incident IDs
                                            </p>
                                            <p className="mt-1 text-xs text-slate-700">
                                                {candidate.incidentIds.join(', ')}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })
                        )}

                        <p className="text-xs text-slate-500">
                            Prototype note: Shared dependency relationships are illustrative
                            sample architecture data, not verified production dependencies.
                            Correlation results identify investigation candidates, not
                            confirmed root causes.
                        </p>
                    </div>
                ) : activeView === 'Problem Records' ? (
                <div className="mt-6 space-y-3">
                    {problems.map((problem) => {
                        const serviceName = getServiceName(problem.serviceId);
                        const assignedUser =
                            USERS_RECORDS.find(
                                (user) => user.userId === problem.assignedToUserId,
                            );
                        const assignmentGroup =
                            ASSIGNMENT_GROUPS.find(
                                (group) => group.groupId === problem.assignmentGroupId,
                            );

                        return (
                            <button
                                key={problem.problemId}
                                type="button"
                                onClick={() => setSelectedProblemId(problem.problemId)}
                                className="w-full rounded-md border border-slate-200 p-4 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/30"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-blue-700">
                                        {problem.problemId}
                                    </span>
                                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                                        {problem.state}
                                    </span>
                                </div>

                                <h3 className="mt-2 font-semibold text-slate-900">
                                    {problem.shortDescription}
                                </h3>

                                <p className="mt-1 text-sm text-slate-600">
                                    {problem.description}
                                </p>

                                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                    <div>
                                        <p className="text-xs text-slate-500">Priority</p>
                                        <p className="text-sm font-medium text-slate-800">
                                            {problem.priority}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">Affected service</p>
                                        <p className="text-sm font-medium text-slate-800">
                                            {serviceName}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">Assignment group</p>
                                        <p className="text-sm font-medium text-slate-800">
                                            {assignmentGroup?.groupName ?? problem.assignmentGroupId}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">Assigned analyst</p>
                                        <p className="text-sm font-medium text-slate-800">
                                            {assignedUser?.fullName ?? problem.assignedToUserId}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">Related incidents</p>
                                        <p className="text-sm font-medium text-slate-800">
                                            {problem.relatedIncidentIds.length}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">Detection method</p>
                                        <p className="text-sm font-medium text-slate-800">
                                            {problem.detectionMethod}
                                        </p>
                                    </div>
                                </div>
                            </button>
                                );
                                         })}

                {selectedProblem && (
                    <div className="mt-6 rounded-lg border border-blue-200 bg-blue-50/30 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-semibold text-blue-700">
                                    PROBLEM DETAILS
                                </p>
                                <h3 className="mt-1 text-lg font-semibold text-slate-900">
                                    {selectedProblem.problemId}
                                </h3>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedProblemId(null)}
                                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                            >
                                Close Details
                            </button>
                        </div>

                        <h4 className="mt-4 font-semibold text-slate-900">
                            {selectedProblem.shortDescription}
                        </h4>

                        <p className="mt-2 text-sm text-slate-600">
                            {selectedProblem.description}
                        </p>

                        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <div>
                                <p className="text-xs text-slate-500">Priority</p>
                                <p className="text-sm font-medium text-slate-800">
                                    {selectedProblem.priority}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">State</p>
                                <p className="text-sm font-medium text-slate-800">
                                    {selectedProblem.state}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">Affected service</p>
                                <p className="text-sm font-medium text-slate-800">
                                    {getServiceName(selectedProblem.serviceId)}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">Detection method</p>
                                <p className="text-sm font-medium text-slate-800">
                                    {selectedProblem.detectionMethod}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">Related incidents</p>
                                <p className="text-sm font-medium text-slate-800">
                                    {selectedProblem.relatedIncidentIds.join(', ')}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">Created</p>
                                <p className="text-sm font-medium text-slate-800">
                                    {new Date(selectedProblem.createdAt).toLocaleDateString()}
                                </p>
                            </div>
                        </div>
            <div className="mt-5 border-t border-slate-200 pt-4">
                 <h4 className="text-sm font-semibold text-slate-800">
                    Activity History
           </h4>

    <div className="mt-3 space-y-3">
        {problemActivities
            .filter(
                (activity) =>
                    activity.problemId === selectedProblem.problemId
            )
            .map((activity) => (
                <div
                    key={activity.activityId}
                    className="rounded-lg border border-slate-200 bg-white p-3"
                >
                    <p className="text-xs text-slate-500">
                        {new Date(activity.timestamp).toLocaleString()}
                    </p>

                    <p className="mt-1 text-sm font-medium text-slate-800">
                    {USERS_RECORDS.find(
                        (user) => user.userId === activity.actorUserId
                    )?.fullName || activity.actorUserId}
                    </p>

                                       {activity.activityType === 'Status Change' ? (
                        <p className="mt-1 text-sm text-slate-600">
                            State changed from{' '}
                            <span className="font-medium">
                                {activity.previousValue}
                            </span>{' '}
                            to{' '}
                            <span className="font-medium">
                                {activity.newValue}
                            </span>
                        </p>
                    ) : (
                        <p className="mt-1 text-sm font-medium text-slate-700">
                            {activity.activityType}
                            {activity.newValue && `: ${activity.newValue}`}
                        </p>
                    )}

                            {activity.notes && (
                    <p className="mt-2 text-sm text-slate-600">
                            {activity.notes}
                    </p>
                    )}
                </div>
            ))}

        {problemActivities.filter(
            (activity) =>
                activity.problemId === selectedProblem.problemId
        ).length === 0 && (
            <p className="text-sm text-slate-500">
                No activity has been recorded for this problem.
            </p>
        )}
    </div>
</div>
                        <div className="mt-5 border-t border-slate-200 pt-4">
                            <h4 className="text-sm font-semibold text-slate-800">
                                Investigation Information
                            </h4>

                            <p className="mt-3 text-xs font-medium text-slate-500">
    Root Cause
</p>

<textarea
    value={rootCauseDraft}
    onChange={(event) => setRootCauseDraft(event.target.value)}
    placeholder="Document the identified root cause..."
    rows={4}
    className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
/>

<button
    type="button"
    onClick={handleSaveRootCause}
    disabled={
        !rootCauseDraft.trim() ||
        rootCauseDraft.trim() === selectedProblem.rootCause
    }
    className="mt-3 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
>
    Save Root Cause
</button>

                            <p className="mt-3 text-xs font-medium text-slate-500">
    Workaround
</p>

<textarea
    value={workaroundDraft}
    onChange={(event) => setWorkaroundDraft(event.target.value)}
    placeholder="Document the workaround..."
    rows={4}
    className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
/>

<button
    type="button"
    onClick={handleSaveWorkaround}
    disabled={
        !workaroundDraft.trim() ||
        workaroundDraft.trim() === selectedProblem.workaround
    }
    className="mt-3 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
>
    Save Workaround
</button>

                            <p className="mt-3 text-xs font-medium text-slate-500">
                                Permanent Fix
                            </p>
                            <p className="mt-1 text-sm text-slate-700">
                                {selectedProblem.permanentFix || 'Not yet documented'}
                            </p>
                            <div className="mt-5 border-t border-slate-200 pt-4">
    <h4 className="text-sm font-semibold text-slate-800">
        Add Investigation Note
    </h4>

    <textarea
        value={investigationNote}
        onChange={(event) => setInvestigationNote(event.target.value)}
        placeholder="Document investigation findings, observations, or troubleshooting steps..."
        rows={4}
        className="mt-3 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
    />

    <button
        type="button"
        onClick={handleAddInvestigationNote}
        disabled={!investigationNote.trim()}
        className="mt-3 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
        Save Investigation Note
    </button>
</div>
                          <div className="mt-5 border-t border-slate-200 pt-4">
    <h4 className="text-sm font-semibold text-slate-800">
        Problem Lifecycle
    </h4>

    <p className="mt-1 text-xs text-slate-500">
        Select an allowed next state to advance this problem.
    </p>

    <div className="mt-3 flex flex-wrap items-center gap-3">
        <select
            value={nextProblemState}
            onChange={(event) => {
                setNextProblemState(event.target.value as ProblemState | '');
                setTransitionError([]);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
        >
            <option value="">Select next state</option>
            {Object.keys(PROBLEM_STATE_TRANSITIONS)
                .filter((state) =>
                    canTransitionProblem(
                        selectedProblem.state,
                        state as ProblemState,
                    ),
                )
                .map((state) => (
                    <option key={state} value={state}>
                        {state}
                    </option>
                ))}
        </select>

        <button
            type="button"
            onClick={handleProblemTransition}
            disabled={!nextProblemState}
            className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
            Update State
        </button>
    </div>
            {selectedProblem.state === 'Rejected' &&
        nextProblemState === 'Under Review' && (
            <div className="mt-3">
                <label className="mb-1 block text-sm font-medium text-slate-700">
                    Reason for Reopening *
                </label>

                <textarea
                    value={reopeningReason}
                    onChange={(event) => {
                        setReopeningReason(event.target.value);
                        setTransitionError([]);
                    }}
                    placeholder="Explain why this rejected problem needs to be reconsidered..."
                    rows={3}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                />

                <p className="mt-1 text-xs text-slate-500">
                    A reopening explanation is required for audit purposes.
                </p>
            </div>
        )}
    {transitionError.length > 0 && (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3">
            <p className="text-sm font-semibold text-red-800">
                Transition blocked
            </p>
            <ul className="mt-1 list-disc pl-5 text-sm text-red-700">
                {transitionError.map((error, index) => (
                    <li key={index}>{error}</li>
                ))}
            </ul>
        </div>
                )}
        </div>  
                        </div>
                    </div>
                )}
                </div>
                                    ) : activeView === 'Known Errors' ? (
                    <div className="mt-6 space-y-4">
                        <div>
                            <h3 className="text-lg font-semibold text-slate-900">
                                Known Errors
                            </h3>
                            <p className="mt-1 text-sm text-slate-500">
                                Documented root causes, workarounds, and permanent fixes.
                            </p>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-white p-4">
                            <h4 className="font-semibold text-slate-900">
                                Create Known Error
                            </h4>

                            <p className="mt-1 text-xs text-slate-500">
                                Select a Problem that has reached Known Error status and has documented root cause and workaround.
                            </p>

                            <div className="mt-4 space-y-3">
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-slate-700">
                                        Source Problem
                                    </label>

                                    <select
                                        value={selectedKnownErrorProblemId}
                                        onChange={(event) => {
                                            setSelectedKnownErrorProblemId(event.target.value);
                                            setKnownErrorFormError('');
                                        }}
                                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                    >
                                        <option value="">Select an eligible Problem</option>
                                        {problems
                                            .filter((problem) =>
                                                problem.state === 'Known Error' &&
                                                Boolean(problem.rootCause?.trim()) &&
                                                Boolean(problem.workaround?.trim()) &&
                                                !knownErrors.some(
                                                    (knownError) =>
                                                        knownError.problemId === problem.problemId,
                                                ),
                                            )
                                            .map((problem) => (
                                                <option
                                                    key={problem.problemId}
                                                    value={problem.problemId}
                                                >
                                                    {problem.problemId} — {problem.shortDescription}
                                                </option>
                                            ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-sm font-medium text-slate-700">
                                        Known Error Description *
                                    </label>

                                    <textarea
                                        value={knownErrorDescription}
                                        onChange={(event) => setKnownErrorDescription(event.target.value)}
                                        placeholder="Describe the known error and its impact..."
                                        rows={3}
                                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-sm font-medium text-slate-700">
                                        Permanent Fix
                                    </label>

                                    <textarea
                                        value={knownErrorPermanentFix}
                                        onChange={(event) => setKnownErrorPermanentFix(event.target.value)}
                                        placeholder="Document the permanent fix if known. This field is optional."
                                        rows={3}
                                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                    />
                                </div>

                                {knownErrorFormError && (
                                    <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                                        {knownErrorFormError}
                                    </p>
                                )}

                                <button
                                    type="button"
                                    onClick={handleCreateKnownError}
                                    disabled={!selectedKnownErrorProblemId || !knownErrorDescription.trim()}
                                    className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    Create Known Error
                                </button>
                            </div>
                        </div>
                        {knownErrors.length === 0 ? (
                            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                                <Activity className="mx-auto h-8 w-8 text-slate-400" />
                                <p className="mt-3 text-sm font-medium text-slate-700">
                                    No Known Errors recorded
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    Known Error records will appear here after they are created from investigated problems.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {knownErrors.map((knownError) => {
                                    const linkedProblem = problems.find(
                                        (problem) => problem.problemId === knownError.problemId
                                    );

                                    return (
                                        <div
                                            key={knownError.knownErrorId}
                                            className="rounded-lg border border-slate-200 bg-white p-4"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div>
                                                    <h4 className="font-semibold text-slate-900">
                                                        {knownError.knownErrorId}
                                                    </h4>
                                                    <p className="mt-1 text-sm text-slate-700">
                                                        {knownError.description}
                                                    </p>
                                                </div>
                                                                                                <select
                                                    value={knownError.status}
                                                    onChange={(event) =>
                                                        handleKnownErrorStatusChange(
                                                            knownError.knownErrorId,
                                                            event.target.value as ProblemKnownErrorRecord['status'],
                                                        )
                                                    }
                                                    disabled={knownError.status === 'Resolved'}
                                                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
                                                >
                                                    <option value={knownError.status}>
                                                        {knownError.status}
                                                    </option>

                                                    {knownError.status === 'Active' && (
                                                        <option value="Fix in Progress">
                                                            Fix in Progress
                                                        </option>
                                                    )}

                                                    {knownError.status === 'Fix in Progress' && (
                                                        <option value="Resolved">
                                                            Resolved
                                                        </option>
                                                    )}
                                                        </select>
                                            </div>

                                            <p className="mt-3 text-xs text-slate-500">
                                                Related Problem: {linkedProblem?.problemId ?? knownError.problemId}
                                                {linkedProblem ? ` — ${linkedProblem.shortDescription}` : ''}
                                            </p>

                                            <div className="mt-3 grid gap-3 md:grid-cols-2">
                                                <div>
                                                    <p className="text-xs font-semibold uppercase text-slate-500">
                                                        Workaround
                                                    </p>
                                                    <p className="mt-1 text-sm text-slate-700">
                                                        {knownError.workaround}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs font-semibold uppercase text-slate-500">
                                                        Permanent Fix
                                                    </p>
                                                    <p className="mt-1 text-sm text-slate-700">
                                                        {knownError.permanentFix || 'Not documented'}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                        <Activity className="mx-auto h-8 w-8 text-slate-400" />
                        <p className="mt-3 text-sm font-medium text-slate-700">
                            Workspace under development
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            Problem Management functionality will be added here.
                        </p>
                    </div>
                )}
                
            </div>
        </section>
    );
}


