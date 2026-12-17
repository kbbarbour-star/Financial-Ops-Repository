
import type { IncidentRecord } from '../types/itsm';

export interface ProblemCandidate {
  serviceId: string;
  incidentIds: string[];
  incidentCount: number;
  earliestIncidentAt: string;
  latestIncidentAt: string;
  highestPriority: IncidentRecord['priority'];
  reason: string;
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
    throw new Error('Window hours must be positive and minimum incidents must be at least 2.');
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

  for (const [serviceId, serviceIncidents] of incidentsByService) {
    if (serviceIncidents.length < minimumIncidents) {
      continue;
    }

    const sortedIncidents = [...serviceIncidents].sort(
      (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );

    const highestPriority = sortedIncidents.reduce(
      (highest, incident) =>
        PRIORITY_RANK[incident.priority] < PRIORITY_RANK[highest]
          ? incident.priority
          : highest,
      'P4' as IncidentRecord['priority'],
    );

    candidates.push({
      serviceId,
      incidentIds: sortedIncidents.map((incident) => incident.incidentId),
      incidentCount: sortedIncidents.length,
      earliestIncidentAt: sortedIncidents[0].createdAt,
      latestIncidentAt: sortedIncidents[sortedIncidents.length - 1].createdAt,
      highestPriority,
      reason: `${sortedIncidents.length} incidents affected service ${serviceId} within ${windowHours} hours.`,
    });
  }

  return candidates.sort(
    (a, b) =>
      PRIORITY_RANK[a.highestPriority] - PRIORITY_RANK[b.highestPriority] ||
      b.incidentCount - a.incidentCount,
  );
}
