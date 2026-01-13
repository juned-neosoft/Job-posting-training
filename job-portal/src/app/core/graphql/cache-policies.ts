import { TypePolicies, FieldPolicy } from '@apollo/client/core';

/**
 * Custom merge function for paginated lists
 * Handles both offset-based and cursor-based pagination
 */
function createPaginatedFieldPolicy<T = any>(): FieldPolicy<T[]> {
    return {
        keyArgs: false, // Don't create separate cache entries for different pagination args
        merge(existing = [], incoming, { args }) {
            // If offset is 0, replace the entire list (fresh fetch)
            if (args?.['offset'] === 0) {
                return incoming;
            }

            // Otherwise, append to existing list (load more)
            return [...existing, ...incoming];
        },
        read(existing) {
            // Return all items for the UI to display the full list
            return existing as any;
        },
    };
}

/**
 * Cursor-based pagination field policy
 */
function createCursorPaginatedFieldPolicy<T = any>(): FieldPolicy<T> {
    return {
        keyArgs: ['filters'], // Only filters affect cache key, not cursor
        merge(existing, incoming, { args }) {
            if (!existing) {
                return incoming;
            }

            // If no cursor (first page), replace
            if (!args?.['after']) {
                return incoming;
            }

            // Merge edges
            const existingEdges = (existing as any)?.edges || [];
            const incomingEdges = (incoming as any)?.edges || [];

            return {
                ...(incoming as any),
                edges: [...existingEdges, ...incomingEdges],
            };
        },
    };
}

/**
 * Type policies for Apollo InMemoryCache
 * Defines how different types are cached and normalized
 */
export const typePolicies: TypePolicies = {
    Query: {
        fields: {
            // Jobs list with offset pagination
            jobs: createPaginatedFieldPolicy(),

            // Search results with cursor pagination
            searchJobs: createCursorPaginatedFieldPolicy(),

            // User's applications
            myApplications: createPaginatedFieldPolicy(),

            // User's posted jobs
            myPostedJobs: createPaginatedFieldPolicy(),
        },
    },

    Job: {
        keyFields: ['id'], // Use 'id' as the unique identifier
        fields: {
            // Client-only field for favorites
            isFavorite: {
                read(_, { readField, variables }) {
                    // This will be handled by reactive variables
                    // Defined in favorites.state.ts
                    return false; // Default value
                },
            },

            // Computed field: isExpired
            isExpired: {
                read(_, { readField }) {
                    const deadline = readField<string>('deadline');
                    if (!deadline) return false;
                    return new Date(deadline) < new Date();
                },
            },

            // Computed field: daysUntilDeadline
            daysUntilDeadline: {
                read(_, { readField }) {
                    const deadline = readField<string>('deadline');
                    if (!deadline) return null;

                    const now = new Date();
                    const deadlineDate = new Date(deadline);
                    const diffTime = deadlineDate.getTime() - now.getTime();
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                    return diffDays;
                },
            },
        },
    },

    User: {
        keyFields: ['id'],
        fields: {
            // Full name computed from firstName and lastName
            fullName: {
                read(_, { readField }) {
                    const firstName = readField<string>('firstName');
                    const lastName = readField<string>('lastName');
                    return `${firstName || ''} ${lastName || ''}`.trim();
                },
            },
        },
    },

    Application: {
        keyFields: ['id'],
        fields: {
            // Computed field: canWithdraw
            canWithdraw: {
                read(_, { readField }) {
                    const status = readField<string>('status');
                    return status === 'PENDING' || status === 'UNDER_REVIEW';
                },
            },
        },
    },

    // Pagination result types
    JobConnection: {
        keyFields: false, // Don't normalize, always merge
        fields: {
            edges: {
                merge(existing = [], incoming) {
                    return incoming;
                },
            },
        },
    },
};

/**
 * Cache garbage collection configuration
 * Automatically removes old data from cache
 */
export const cacheConfig = {
    typePolicies,

    // Garbage collection options
    possibleTypes: {}, // Add if using unions/interfaces

    // Data ID from object - custom cache key generation
    dataIdFromObject(responseObject: any) {
        switch (responseObject.__typename) {
            case 'Job':
            case 'User':
            case 'Application':
                return `${responseObject.__typename}:${responseObject.id}`;
            default:
                return undefined;
        }
    },
};

/**
 * Evict old cache entries based on age
 * Call this periodically or on app startup
 */
export function evictOldCacheEntries(cache: any, maxAgeMs: number = 1000 * 60 * 60 * 24) {
    // This is a placeholder - implement based on your needs
    // You can track timestamps in cache and evict old entries
    const now = Date.now();

    // Example: Evict all jobs older than maxAgeMs
    cache.modify({
        fields: {
            jobs(existingJobRefs: any[], { readField }: any) {
                return existingJobRefs.filter((jobRef) => {
                    const postedAt = readField('postedAt', jobRef);
                    if (!postedAt) return true;

                    const age = now - new Date(postedAt).getTime();
                    return age < maxAgeMs;
                });
            },
        },
    });
}
