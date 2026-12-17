
import type { IncidentRecord } from '../types/itsm';
import {
    SERVICE_DEPENDENCIES,
    type ServiceDependencyRecord,
} from '../data/serviceDependencies';

export interface ProblemCandidate {
    serviceId: string;
    incidentIds: string[];
    incidentCount: number;
    earliestIncidentAt: string;
    latestIncidentAt: string;
    highestPriority: IncidentRecord['priority'];
    reason: string;
    correlationType: 'Same Service' | 'Shared Dependency';
    sharedDependencyId?: string;
    sharedDependencyName?: string;
}

interface CorrelationOptions {
    referenceTime: string;
    windowHours?: number;
    minimumIncidents?: number;
}

const PRIORITY_RANK: Record<IncidentRecord['priority'], number> = {
    P1: 1,
    P2: 2,
    P3: 3,
    P4: 4,
};

function getHighestPriority(
    incidents: IncidentRecord[],
): IncidentRecord['priority'] {
    return incidents.reduce(
        (highest, incident) =>
            PRIORITY_RANK[incident.priority] < PRIORITY_RANK[highest]
                ? incident.priority
                : highest,
        'P4' as IncidentRecord['priority'],
    );
}

function buildCandidate(
    incidents: IncidentRecord[],
    options: {
        correlationType: ProblemCandidate['correlationType'];
        serviceId: string;
        reason: string;
        sharedDependency?: ServiceDependencyRecord;
    },
): ProblemCandidate {
    const sortedIncidents = [...incidents].sort(
        (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );

    return {
        serviceId: options.serviceId,
        incidentIds: sortedIncidents.map((incident) => incident.incidentId),
        incidentCount: sortedIncidents.length,
        earliestIncidentAt: sortedIncidents[0].createdAt,
        latestIncidentAt: sortedIncidents[sortedIncidents.length - 1].createdAt,
        highestPriority: getHighestPriority(sortedIncidents),
        reason: options.reason,
        correlationType: options.correlationType,
        ...(options.sharedDependency
            ? {
                sharedDependencyId: options.sharedDependency.upstreamServiceId,
                sharedDependencyName: options.sharedDependency.description,
            }
            : {}),
    };
}

export function detectRecurringServiceIncidents(
    incidents: IncidentRecord[],
    options: CorrelationOptions,
): ProblemCandidate[] {
    const {
        referenceTime,
        windowHours = 168,
        minimumIncidents = 2,
    } = options;

    const referenceTimestamp = Date.parse(referenceTime);

    if (!Number.isFinite(referenceTimestamp)) {
        throw new Error('A valid reference time must be provided.');
    }

    if (windowHours <= 0 || minimumIncidents < 2) {
        throw new Error(
            'Window hours must be positive and minimum incidents must be at least 2.',
        );
    }

    const windowStart = referenceTimestamp - windowHours * 60 * 60 * 1000;

    const eligibleIncidents = incidents.filter((incident) => {
        const createdTimestamp = Date.parse(incident.createdAt);

        return (
            Number.isFinite(createdTimestamp) &&
            createdTimestamp >= windowStart &&
            createdTimestamp <= referenceTimestamp
        );
    });

    const incidentsByService = new Map<string, IncidentRecord[]>();

    for (const incident of eligibleIncidents) {
        const serviceIncidents = incidentsByService.get(incident.serviceId) ?? [];
        serviceIncidents.push(incident);
        incidentsByService.set(incident.serviceId, serviceIncidents);
    }

    const candidates: ProblemCandidate[] = [];

    // Signal 1: Recurring incidents affecting the same service.
    for (const [serviceId, serviceIncidents] of incidentsByService) {
        if (serviceIncidents.length < minimumIncidents) {
            continue;
        }

        candidates.push(
            buildCandidate(serviceIncidents, {
                correlationType: 'Same Service',
                serviceId,
                reason: `${serviceIncidents.length} incidents affected service ${serviceId} within ${windowHours} hours.`,
            }),
        );
    }

    // Signal 2: Incidents affecting different services with a shared dependency.
    const dependenciesByUpstream = new Map<string, ServiceDependencyRecord[]>();

    for (const dependency of SERVICE_DEPENDENCIES) {
        const relationships =
            dependenciesByUpstream.get(dependency.upstreamServiceId) ?? [];

        relationships.push(dependency);
        dependenciesByUpstream.set(dependency.upstreamServiceId, relationships);
    }

    for (const [upstreamServiceId, dependencies] of dependenciesByUpstream) {
        const affectedServiceIds = new Set(
            dependencies.map((dependency) => dependency.dependentServiceId),
        );

        const relatedIncidents = eligibleIncidents.filter((incident) =>
            affectedServiceIds.has(incident.serviceId),
        );

        const distinctAffectedServices = new Set(
            relatedIncidents.map((incident) => incident.serviceId),
        );

        if (
            relatedIncidents.length < minimumIncidents ||
            distinctAffectedServices.size < 2
        ) {
            continue;
        }

        const representativeDependency = dependencies[0];

        candidates.push(
            buildCandidate(relatedIncidents, {
                correlationType: 'Shared Dependency',
                serviceId: upstreamServiceId,
                reason: `${relatedIncidents.length} incidents affected ${distinctAffectedServices.size} dependent services sharing upstream service ${upstreamServiceId}.`,
                sharedDependency: representativeDependency,
            }),
        );
    }

    return candidates.sort(
        (a, b) =>
            PRIORITY_RANK[a.highestPriority] - PRIORITY_RANK[b.highestPriority] ||
            b.incidentCount - a.incidentCount,
    );
}
