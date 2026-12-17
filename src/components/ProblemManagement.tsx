
import { INCIDENTS_RECORDS, REFERENCE_CLOCK_ISO } from '../data/incidentsAndActivity';
import { SERVICES_RECORDS } from '../data/services';
import { detectRecurringServiceIncidents } from '../utils/problemCorrelation';
import { useState } from 'react';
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

    const problemCandidates = detectRecurringServiceIncidents(
        INCIDENTS_RECORDS,
        {
            referenceTime: REFERENCE_CLOCK_ISO,
            windowHours: 168,
            minimumIncidents: 2,
        },
    );

    const selectedView = VIEWS.find((view) => view.id === activeView)!;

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

            <div className="rounded-lg border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-3">
                    <selectedView.icon className="h-5 w-5 text-blue-700" />
                    <h2 className="text-lg font-semibold text-slate-900">
                        {activeView}
                    </h2>
                </div>

                <p className="mt-2 text-sm text-slate-600">
                    {selectedView.description}
                </p>

                {activeView === 'Incident Correlation' ? (
                    <div className="mt-6 space-y-4">
                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                                    Total Candidates
                                </p>
                                <p className="mt-1 text-2xl font-semibold text-slate-900">
                                    {problemCandidates.length}
                                </p>
                            </div>

                            <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                                    Same-Service Patterns
                                </p>
                                <p className="mt-1 text-2xl font-semibold text-slate-900">
                                    {sameServiceCount}
                                </p>
                            </div>

                            <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                                    Shared Dependencies
                                </p>
                                <p className="mt-1 text-2xl font-semibold text-slate-900">
                                    {sharedDependencyCount}
                                </p>
                            </div>
                        </div>

                        <div className="rounded-md border border-slate-200 p-4">
                            <p className="text-sm font-medium text-slate-800">
                                Correlation analysis settings
                            </p>
                            <p className="mt-1 text-xs text-slate-600">
                                Analysis window: 7 days. Minimum threshold: 2 incidents.
                            </p>
                            <p className="mt-1 text-xs text-slate-600">
                                Detection signals: recurring incidents affecting the same
                                service, or incidents affecting multiple services with a
                                shared upstream dependency.
                            </p>
                        </div>

                        {problemCandidates.length === 0 ? (
                            <div className="rounded-md border border-dashed border-slate-300 p-6 text-center">
                                <Network className="mx-auto h-8 w-8 text-slate-400" />
                                <p className="mt-3 text-sm font-medium text-slate-700">
                                    No correlation candidates detected
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    No incidents met the configured correlation rules in this
                                    analysis window. This does not mean that no underlying
                                    problems exist.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {problemCandidates.map((candidate) => {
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
                                })}
                            </div>
                        )}

                        <p className="text-xs text-slate-500">
                            Prototype note: Shared dependency relationships are illustrative
                            sample architecture data, not verified production dependencies.
                            Correlation results identify investigation candidates, not
                            confirmed root causes.
                        </p>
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
