
/**
 * Illustrative service dependency relationships for the
 * Meridian Financial ITSM portfolio prototype.
 *
 * These relationships are sample architecture data and
 * should not be interpreted as verified production dependencies.
 */

export interface ServiceDependencyRecord {
    dependencyId: string;
    dependentServiceId: string;
    upstreamServiceId: string;
    dependencyType: 'Authentication' | 'Network' | 'Database' | 'Infrastructure';
    description: string;
}

export const SERVICE_DEPENDENCIES: ServiceDependencyRecord[] = [
    {
        dependencyId: 'DEP-001',
        dependentServiceId: 'SVC-312',
        upstreamServiceId: 'SVC-313',
        dependencyType: 'Authentication',
        description: 'Consumer digital banking relies on workforce identity services.',
    },
    {
        dependencyId: 'DEP-002',
        dependentServiceId: 'SVC-324',
        upstreamServiceId: 'SVC-313',
        dependencyType: 'Authentication',
        description: 'Mobile banking relies on centralized identity services.',
    },
    {
        dependencyId: 'DEP-003',
        dependentServiceId: 'SVC-312',
        upstreamServiceId: 'SVC-320',
        dependencyType: 'Network',
        description: 'Digital banking relies on DNS and edge perimeter services.',
    },
    {
        dependencyId: 'DEP-004',
        dependentServiceId: 'SVC-325',
        upstreamServiceId: 'SVC-320',
        dependencyType: 'Network',
        description: 'Open banking APIs rely on DNS and edge perimeter services.',
    },
    {
        dependencyId: 'DEP-005',
        dependentServiceId: 'SVC-301',
        upstreamServiceId: 'SVC-309',
        dependencyType: 'Database',
        description: 'Deposit ledger relies on transactional database infrastructure.',
    },
    {
        dependencyId: 'DEP-006',
        dependentServiceId: 'SVC-302',
        upstreamServiceId: 'SVC-309',
        dependencyType: 'Database',
        description: 'Instant payment processing relies on transactional database infrastructure.',
    },
    {
        dependencyId: 'DEP-007',
        dependentServiceId: 'SVC-303',
        upstreamServiceId: 'SVC-311',
        dependencyType: 'Network',
        description: 'Cross-border wire processing relies on core network connectivity.',
    },
    {
        dependencyId: 'DEP-008',
        dependentServiceId: 'SVC-305',
        upstreamServiceId: 'SVC-311',
        dependencyType: 'Network',
        description: 'Trading services rely on core network connectivity.',
    },
];
