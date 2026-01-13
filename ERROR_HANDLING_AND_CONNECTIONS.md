# GraphQL Error Handling & Multiple Client Connections

This document explains the comprehensive error handling and multiple client connection tracking implemented in the Job Portal application.

## 📋 Table of Contents

1. [Error Handling](#error-handling)
2. [Multiple Client Connections](#multiple-client-connections)
3. [Usage Examples](#usage-examples)
4. [Testing](#testing)

---

## 🚨 Error Handling

### Server-Side Error Handling

#### Built-in Apollo Server Error Codes

The server uses Apollo Server's built-in error types:

- `UNAUTHENTICATED` - User is not authenticated
- `FORBIDDEN` - User doesn't have permission
- `BAD_USER_INPUT` - Validation errors
- `GRAPHQL_PARSE_FAILED` - Query syntax errors
- `GRAPHQL_VALIDATION_FAILED` - Query doesn't match schema
- `INTERNAL_SERVER_ERROR` - Server errors

#### Custom Error Codes

We've defined custom error codes for business logic validation:

```javascript
const CustomErrorCodes = {
    TITLE_TOO_SHORT: 'TITLE_TOO_SHORT',
    INVALID_SALARY: 'INVALID_SALARY',
    DUPLICATE_JOB: 'DUPLICATE_JOB',
    DATABASE_ERROR: 'DATABASE_ERROR'
};
```

#### Server Error Formatting

The server's `formatError` function:

1. **Logs all errors** with timestamp and error code
2. **Categorizes errors** based on error codes
3. **Masks sensitive information** in production
4. **Adds timestamps** to all error responses
5. **Provides detailed context** in development mode

Example server error handling:

```javascript
formatError: (err) => {
    const isProduction = process.env.NODE_ENV === 'production';
    
    console.error('[Server Error]:', {
        message: err.message,
        code: err.extensions?.code,
        path: err.path,
        timestamp: new Date().toISOString()
    });

    // Handle different error types
    if (err.extensions?.code === 'UNAUTHENTICATED') {
        console.warn('⚠️  Authentication error - user needs to log in');
    } else if (err.extensions?.code === CustomErrorCodes.TITLE_TOO_SHORT) {
        console.warn('⚠️  Custom validation: Title too short');
    }
    // ... more error handling

    return {
        message: err.message,
        locations: err.locations,
        path: err.path,
        extensions: {
            code: err.extensions?.code || 'INTERNAL_SERVER_ERROR',
            ...err.extensions,
            timestamp: new Date().toISOString(),
            stacktrace: isProduction ? undefined : err.extensions?.exception?.stacktrace
        }
    };
}
```

### Client-Side Error Handling

#### Error Link Configuration

The client uses Apollo's `onError` link to handle errors globally:

```typescript
export const errorLink = onError((errorResponse: any) => {
    const { graphQLErrors, networkError, operation, forward } = errorResponse;

    if (graphQLErrors) {
        graphQLErrors.forEach(({ message, locations, path, extensions }: any) => {
            const errorCode = extensions?.['code'];
            
            // Handle based on error code
            if (errorCode === ApolloServerErrorCode.UNAUTHENTICATED) {
                console.warn('⚠️  Authentication error detected');
                // Could redirect to login
            } else if (errorCode === CustomErrorCodes.TITLE_TOO_SHORT) {
                console.warn('⚠️  Custom validation: Title is too short', extensions);
            }
            // ... more error handling
        });
    }

    if (networkError) {
        // Handle network errors with retry logic
    }
});
```

#### Error Code Constants

Both server and client share the same error code constants for consistency:

**Client-side (`error-handler.ts`):**

```typescript
export const ApolloServerErrorCode = {
    GRAPHQL_PARSE_FAILED: 'GRAPHQL_PARSE_FAILED',
    GRAPHQL_VALIDATION_FAILED: 'GRAPHQL_VALIDATION_FAILED',
    BAD_USER_INPUT: 'BAD_USER_INPUT',
    UNAUTHENTICATED: 'UNAUTHENTICATED',
    FORBIDDEN: 'FORBIDDEN',
    INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR'
} as const;

export const CustomErrorCodes = {
    TITLE_TOO_SHORT: 'TITLE_TOO_SHORT',
    INVALID_SALARY: 'INVALID_SALARY',
    DUPLICATE_JOB: 'DUPLICATE_JOB',
    DATABASE_ERROR: 'DATABASE_ERROR'
} as const;
```

#### Retry Logic

The error link implements exponential backoff retry for network errors:

- **Max retries:** 3
- **Backoff strategy:** Exponential (2^retryCount * 1000ms)
- **Only retries:** Network errors (not GraphQL errors)

---

## 👥 Multiple Client Connections

### Server-Side Connection Tracking

The server tracks all WebSocket connections for GraphQL subscriptions:

```javascript
// Track connected clients
const connectedClients = new Map();
let clientIdCounter = 0;

subscriptions: {
    path: '/graphql',
    onConnect: (connectionParams, webSocket, context) => {
        const clientId = ++clientIdCounter;
        const clientInfo = {
            id: clientId,
            connectedAt: new Date().toISOString(),
            authorization: connectionParams?.authorization || null,
            userAgent: context?.request?.headers?.['user-agent'] || 'Unknown'
        };
        
        connectedClients.set(clientId, clientInfo);
        
        console.log(`[WebSocket] ✅ Client #${clientId} connected. Total clients: ${connectedClients.size}`);
        
        return { clientId, authorization: connectionParams?.authorization };
    },
    onDisconnect: (webSocket, context) => {
        // Track disconnections and session duration
        const client = connectedClients.get(clientId);
        const sessionDuration = (Date.now() - new Date(client.connectedAt).getTime()) / 1000;
        connectedClients.delete(clientId);
        
        console.log(`[WebSocket] ❌ Client #${clientId} disconnected`);
        console.log(`[WebSocket] Session duration: ${sessionDuration.toFixed(2)}s`);
    }
}
```

### Features

1. **Unique Client IDs** - Each connection gets a unique ID
2. **Connection Metadata** - Tracks connection time, authorization, user agent
3. **Session Duration** - Logs how long each client was connected
4. **Real-time Monitoring** - Console logs show connection/disconnection events
5. **Client Count** - Always shows total number of connected clients

### Client-Side WebSocket Configuration

The Angular client is configured with automatic reconnection:

```typescript
const ws = new GraphQLWsLink(createClient({
    url: 'ws://localhost:4000/graphql',
    connectionParams: () => {
        const token = localStorage.getItem('auth_token');
        return {
            authorization: token ? `Bearer ${token}` : '',
        };
    },
    shouldRetry: () => true,
    retryAttempts: 5,
    retryWait: (retries) => {
        return new Promise((resolve) => {
            setTimeout(resolve, Math.min(1000 * Math.pow(2, retries), 10000));
        });
    },
}));
```

---

## 💡 Usage Examples

### Example 1: Handling Validation Errors

```typescript
this.apollo.mutate({
    mutation: CREATE_JOB,
    variables: {
        input: {
            title: 'AB', // Too short!
            company: 'Test Company',
            location: 'Remote',
            description: 'Test'
        }
    }
}).subscribe({
    error: (error) => {
        if (error.graphQLErrors?.[0]?.extensions?.code === CustomErrorCodes.TITLE_TOO_SHORT) {
            const minLength = error.graphQLErrors[0].extensions.minLength;
            alert(`Title must be at least ${minLength} characters`);
        }
    }
});
```

### Example 2: Handling Authentication Errors

```typescript
this.apollo.query({
    query: GET_JOBS
}).subscribe({
    error: (error) => {
        if (error.graphQLErrors?.[0]?.extensions?.code === ApolloServerErrorCode.UNAUTHENTICATED) {
            // Redirect to login
            this.router.navigate(['/login']);
        }
    }
});
```

### Example 3: Handling Duplicate Job Error

```typescript
this.apollo.mutate({
    mutation: CREATE_JOB,
    variables: { input: jobData }
}).subscribe({
    error: (error) => {
        const errorCode = error.graphQLErrors?.[0]?.extensions?.code;
        
        if (errorCode === CustomErrorCodes.DUPLICATE_JOB) {
            const existingJobId = error.graphQLErrors[0].extensions.existingJobId;
            alert(`This job already exists (ID: ${existingJobId})`);
        }
    }
});
```

---

## 🧪 Testing

### Test Error Handling

1. **Start the server:**
   ```bash
   cd server
   npm start
   ```

2. **Test different error scenarios:**

   - **Title too short:** Create a job with title < 3 characters
   - **Invalid salary:** Create a job with negative salary
   - **Duplicate job:** Create the same job twice
   - **Unauthenticated:** Remove auth token and try to create a job

3. **Check console logs:**
   - Server logs will show error codes and categorization
   - Client logs will show error handling with emojis

### Test Multiple Connections

1. **Open multiple browser tabs** pointing to the application

2. **Check server console:**
   ```
   [WebSocket] ✅ Client #1 connected. Total clients: 1
   [WebSocket] ✅ Client #2 connected. Total clients: 2
   [WebSocket] ✅ Client #3 connected. Total clients: 3
   ```

3. **Create a job in one tab** - all tabs should receive the subscription update

4. **Close a tab:**
   ```
   [WebSocket] ❌ Client #2 disconnected. Total clients: 2
   [WebSocket] Session duration: 45.32s
   ```

### Using the Error Handling Example Component

The `ErrorHandlingExampleComponent` provides buttons to test all error scenarios:

```typescript
import { ErrorHandlingExampleComponent } from './jobs/error-handling-example.component';

// Add to your routes or module
```

---

## 📊 Error Response Format

All errors follow this consistent format:

```json
{
    "errors": [
        {
            "message": "Title must be at least 3 characters long",
            "locations": [{ "line": 2, "column": 3 }],
            "path": ["createJob"],
            "extensions": {
                "code": "TITLE_TOO_SHORT",
                "field": "title",
                "minLength": 3,
                "actualLength": 2,
                "timestamp": "2026-01-12T08:55:00.000Z"
            }
        }
    ]
}
```

---

## 🎯 Best Practices

1. **Always check error codes** instead of parsing error messages
2. **Provide user-friendly messages** based on error codes
3. **Log errors** with sufficient context for debugging
4. **Mask sensitive data** in production
5. **Use retry logic** for transient network errors
6. **Track client connections** for monitoring and debugging
7. **Handle authentication errors** by redirecting to login
8. **Show specific validation errors** to help users correct input

---

## 🔗 Related Files

- **Server:** `server/server.js`
- **Client Error Handler:** `job-portal/src/app/core/graphql/error-handler.ts`
- **Apollo Config:** `job-portal/src/app/app.config.ts`
- **Example Component:** `job-portal/src/app/jobs/error-handling-example.component.ts`
