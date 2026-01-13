import { onError } from '@apollo/client/link/error';
import { Observable } from '@apollo/client/core';

/**
 * Custom Error Codes (matching server-side)
 */
export const CustomErrorCodes = {
    TITLE_TOO_SHORT: 'TITLE_TOO_SHORT',
    INVALID_SALARY: 'INVALID_SALARY',
    DUPLICATE_JOB: 'DUPLICATE_JOB',
    DATABASE_ERROR: 'DATABASE_ERROR'
} as const;

/**
 * Apollo Server Error Codes (built-in)
 */
export const ApolloServerErrorCode = {
    GRAPHQL_PARSE_FAILED: 'GRAPHQL_PARSE_FAILED',
    GRAPHQL_VALIDATION_FAILED: 'GRAPHQL_VALIDATION_FAILED',
    BAD_USER_INPUT: 'BAD_USER_INPUT',
    UNAUTHENTICATED: 'UNAUTHENTICATED',
    FORBIDDEN: 'FORBIDDEN',
    PERSISTED_QUERY_NOT_FOUND: 'PERSISTED_QUERY_NOT_FOUND',
    PERSISTED_QUERY_NOT_SUPPORTED: 'PERSISTED_QUERY_NOT_SUPPORTED',
    INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR'
} as const;

/**
 * Global error handler for GraphQL operations
 * Handles network errors, GraphQL errors, and authentication errors
 */
export const errorLink = onError((errorResponse: any) => {
    const { graphQLErrors, networkError, operation, forward } = errorResponse;

    // Handle GraphQL errors with error codes
    if (graphQLErrors) {
        graphQLErrors.forEach(({ message, locations, path, extensions }: any) => {
            const errorCode = extensions?.['code'];

            console.error(
                `[GraphQL error]: Message: ${message}, Code: ${errorCode}, Location: ${locations}, Path: ${path}`
            );

            // Handle errors based on error codes
            if (errorCode === ApolloServerErrorCode.GRAPHQL_PARSE_FAILED) {
                console.error('❌ GraphQL Syntax Error: The query has syntax errors');
            } else if (errorCode === ApolloServerErrorCode.GRAPHQL_VALIDATION_FAILED) {
                console.error('❌ GraphQL Validation Error: The query does not match the schema');
            } else if (errorCode === ApolloServerErrorCode.UNAUTHENTICATED) {
                console.warn('⚠️  Authentication error detected. User may need to log in again.');
                // Could trigger a redirect to login page here
            } else if (errorCode === ApolloServerErrorCode.FORBIDDEN) {
                console.warn('⚠️  Access forbidden. User does not have permission.');
            } else if (errorCode === ApolloServerErrorCode.BAD_USER_INPUT) {
                console.warn('⚠️  Validation error:', message);
            } else if (errorCode === CustomErrorCodes.TITLE_TOO_SHORT) {
                console.warn('⚠️  Custom validation: Title is too short', extensions);
            } else if (errorCode === CustomErrorCodes.INVALID_SALARY) {
                console.warn('⚠️  Custom validation: Invalid salary value', extensions);
            } else if (errorCode === CustomErrorCodes.DUPLICATE_JOB) {
                console.warn('⚠️  Business logic error: Duplicate job posting', extensions);
            } else if (errorCode === CustomErrorCodes.DATABASE_ERROR) {
                console.error('🔥 Database error on server');
            } else if (errorCode === ApolloServerErrorCode.INTERNAL_SERVER_ERROR) {
                console.error('🔥 Internal server error occurred');
            } else {
                console.error('❓ Unknown error code:', errorCode);
            }
        });
    }

    // Handle network errors
    if (networkError) {
        console.error(`[Network error]: ${networkError.message}`);

        // Check if it's a connection error
        if ('statusCode' in networkError) {
            const statusCode = (networkError as any).statusCode;

            if (statusCode === 401) {
                console.warn('⚠️  Unauthorized. Token may have expired.');
            } else if (statusCode === 403) {
                console.warn('⚠️  Forbidden. Insufficient permissions.');
            } else if (statusCode === 500) {
                console.error('🔥 Server error. Please try again later.');
            } else if (statusCode === 503) {
                console.error('🔥 Service unavailable. Server may be down.');
            }
        }
    }

    // Retry logic for network errors
    if (networkError && !graphQLErrors) {
        // Implement exponential backoff retry
        return new Observable((observer) => {
            const maxRetries = 3;
            let retryCount = 0;

            const retry = () => {
                if (retryCount < maxRetries) {
                    retryCount++;
                    const delay = Math.pow(2, retryCount) * 1000; // Exponential backoff

                    console.log(`Retrying operation "${operation.operationName}" (attempt ${retryCount}/${maxRetries}) after ${delay}ms`);

                    setTimeout(() => {
                        const subscriber = {
                            next: observer.next.bind(observer),
                            error: (error: any) => {
                                if (retryCount < maxRetries) {
                                    retry();
                                } else {
                                    observer.error(error);
                                }
                            },
                            complete: observer.complete.bind(observer),
                        };

                        forward(operation).subscribe(subscriber);
                    }, delay);
                } else {
                    observer.error(networkError);
                }
            };

            retry();
        });
    }

    // Fix for "Not all code paths return a value"
    return;
});

/**
 * Parse GraphQL errors for user-friendly display
 */
export function parseGraphQLError(error: any): string {
    if (error.graphQLErrors && error.graphQLErrors.length > 0) {
        return error.graphQLErrors[0].message;
    }

    if (error.networkError) {
        if ('statusCode' in error.networkError) {
            const statusCode = error.networkError.statusCode;
            switch (statusCode) {
                case 401:
                    return 'You need to be logged in to perform this action.';
                case 403:
                    return 'You do not have permission to perform this action.';
                case 404:
                    return 'The requested resource was not found.';
                case 500:
                    return 'A server error occurred. Please try again later.';
                case 503:
                    return 'The service is currently unavailable. Please try again later.';
                default:
                    return 'A network error occurred. Please check your connection.';
            }
        }
        return 'A network error occurred. Please check your connection.';
    }

    return error.message || 'An unexpected error occurred.';
}

/**
 * Check if error is authentication related
 */
export function isAuthError(error: any): boolean {
    if (error.graphQLErrors) {
        return error.graphQLErrors.some(
            (err: any) => err.extensions?.code === 'UNAUTHENTICATED'
        );
    }

    if (error.networkError && 'statusCode' in error.networkError) {
        return error.networkError.statusCode === 401;
    }

    return false;
}
