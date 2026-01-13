const { ApolloServer, gql, PubSub, AuthenticationError, UserInputError, ForbiddenError, ApolloError } = require('apollo-server');

const pubsub = new PubSub();
const JOB_ADDED = 'JOB_ADDED';

// Custom Error Codes
const CustomErrorCodes = {
    TITLE_TOO_SHORT: 'TITLE_TOO_SHORT',
    INVALID_SALARY: 'INVALID_SALARY',
    DUPLICATE_JOB: 'DUPLICATE_JOB',
    DATABASE_ERROR: 'DATABASE_ERROR'
};

// Track connected clients for subscriptions
const connectedClients = new Map();
let clientIdCounter = 0;

// 1. SCHEMA DEFINITION
const typeDefs = gql`
  type User {
    id: ID!
    username: String!
    email: String!
  }

  type LoginResponse {
    token: String!
    user: User!
  }

  type Job {
    id: ID!
    title: String!
    company: String!
    location: String!
    description: String!
    salary: Int
    postedAt: String!
  }

  input JobInput {
    title: String!
    company: String!
    location: String!
    description: String!
    salary: Int
  }

  type Query {
    # PAGINATION: limit and offset
    jobs(limit: Int, offset: Int): [Job!]!
    me: User
  }

  type Mutation {
    login(username: String!, password: String!): LoginResponse!
    createJob(input: JobInput!): Job!
  }

  type Subscription {
    jobAdded: Job!
  }
`;

// 2. MOCK DATA
const users = [
    { id: '1', username: 'admin', password: 'admin', email: 'admin@jobportal.com' },
    { id: '2', username: 'dev', password: 'password123', email: 'dev@jobportal.com' }
];

let jobs = [
    { id: '1', title: 'Senior Frontend Engineer', company: 'TechCorp', location: 'Remote', description: 'Expert React/Angular role', salary: 120000, postedAt: new Date().toISOString() },
    { id: '2', title: 'Backend Developer', company: 'DataFlow', location: 'London, UK', description: 'Node.js and GraphQL expert', salary: 100000, postedAt: new Date().toISOString() }
];

// 3. RESOLVERS
const resolvers = {
    Query: {
        jobs: (_, { limit, offset }, context) => {
            // AUTHENTICATION CHECK
            if (!context.user) throw new AuthenticationError('You must be logged in');

            const start = offset || 0;
            const end = limit ? start + limit : jobs.length;
            return jobs.slice(start, end);
        },
        me: (_, __, context) => context.user
    },
    Mutation: {
        login: (_, { username, password }) => {
            const user = users.find(u => u.username === username && u.password === password);
            if (!user) throw new UserInputError('Invalid username or password');

            // Mock token - in real app use JWT
            const token = `mock-jwt-token-for-${user.id}`;
            const { password: userPassword, ...userWithoutPassword } = user;
            return { token, user: userWithoutPassword };
        },
        createJob: (_, { input }, context) => {
            // AUTHENTICATION CHECK
            if (!context.user) {
                throw new AuthenticationError('Only authorized users can post jobs');
            }

            // ERROR HANDLING: Comprehensive Validation with Custom Error Codes

            // Validate title length
            if (!input.title || input.title.trim().length < 3) {
                throw new UserInputError('Title must be at least 3 characters long', {
                    extensions: {
                        code: CustomErrorCodes.TITLE_TOO_SHORT,
                        field: 'title',
                        minLength: 3,
                        actualLength: input.title?.length || 0
                    }
                });
            }

            // Validate salary if provided
            if (input.salary !== undefined && input.salary !== null) {
                if (input.salary < 0) {
                    throw new UserInputError('Salary cannot be negative', {
                        extensions: {
                            code: CustomErrorCodes.INVALID_SALARY,
                            field: 'salary',
                            value: input.salary
                        }
                    });
                }
            }

            // Check for duplicate job (same title and company)
            const duplicate = jobs.find(
                job => job.title.toLowerCase() === input.title.toLowerCase() &&
                    job.company.toLowerCase() === input.company.toLowerCase()
            );

            if (duplicate) {
                throw new ApolloError('A job with this title already exists at this company', CustomErrorCodes.DUPLICATE_JOB, {
                    existingJobId: duplicate.id,
                    title: input.title,
                    company: input.company
                });
            }

            // Simulate potential database error (for demonstration)
            // Uncomment to test database error handling
            // if (Math.random() < 0.1) {
            //     throw new ApolloError('Failed to save job to database', CustomErrorCodes.DATABASE_ERROR);
            // }

            const newJob = {
                id: String(jobs.length + 1),
                ...input,
                postedAt: new Date().toISOString()
            };
            jobs.unshift(newJob);

            // Publish to subscribers
            pubsub.publish(JOB_ADDED, { jobAdded: newJob });

            console.log(`[Job Created] ID: ${newJob.id}, Title: ${newJob.title}, Connected Clients: ${connectedClients.size}`);

            return newJob;
        }
    },
    Subscription: {
        jobAdded: {
            subscribe: () => pubsub.asyncIterator([JOB_ADDED])
        }
    }
};

// 4. SERVER CONFIGURATION
const server = new ApolloServer({
    typeDefs,
    resolvers,
    // CONTEXT for Authentication
    context: ({ req, connection }) => {
        const token = req ? req.headers.authorization : connection?.context?.authorization;
        // Simple mock auth check
        const user = token ? { id: 'user-1', name: 'Dev User' } : null;
        return { user };
    },
    // ERROR HANDLING: Custom formatting with error codes
    formatError: (err) => {
        // Don't expose internal server error details to the client in production
        const isProduction = process.env.NODE_ENV === 'production';

        console.error('[Server Error]:', {
            message: err.message,
            code: err.extensions?.code,
            path: err.path,
            timestamp: new Date().toISOString()
        });

        // Handle different error types based on error codes
        if (err.extensions?.code === 'UNAUTHENTICATED') {
            console.warn('⚠️  Authentication error - user needs to log in');
        } else if (err.extensions?.code === 'BAD_USER_INPUT') {
            console.warn('⚠️  Validation error:', err.message);
        } else if (err.extensions?.code === CustomErrorCodes.TITLE_TOO_SHORT) {
            console.warn('⚠️  Custom validation: Title too short');
        } else if (err.extensions?.code === CustomErrorCodes.DUPLICATE_JOB) {
            console.warn('⚠️  Business logic error: Duplicate job detected');
        } else if (err.extensions?.code === CustomErrorCodes.DATABASE_ERROR) {
            console.error('🔥 Database error occurred');
        }

        // Custom error mapping or masking for production
        if (err.message.includes('Database') && isProduction) {
            return {
                message: 'Internal Server Error',
                extensions: {
                    code: 'INTERNAL_SERVER_ERROR',
                    timestamp: new Date().toISOString()
                }
            };
        }

        // Return formatted error with additional context
        return {
            message: err.message,
            locations: err.locations,
            path: err.path,
            extensions: {
                code: err.extensions?.code || 'INTERNAL_SERVER_ERROR',
                ...err.extensions,
                timestamp: new Date().toISOString(),
                // Mask stacktrace in production
                stacktrace: isProduction ? undefined : err.extensions?.exception?.stacktrace
            }
        };
    },
    // ADVANCED: APQ Support is enabled by default in Apollo Server
    persistedQueries: {
        cache: 'bounded'
    },
    subscriptions: {
        path: '/graphql',
        onConnect: (connectionParams, webSocket, context) => {
            // Assign unique ID to each client
            const clientId = ++clientIdCounter;
            const clientInfo = {
                id: clientId,
                connectedAt: new Date().toISOString(),
                authorization: connectionParams?.authorization || null,
                userAgent: context?.request?.headers?.['user-agent'] || 'Unknown'
            };

            connectedClients.set(clientId, clientInfo);

            console.log(`[WebSocket] ✅ Client #${clientId} connected. Total clients: ${connectedClients.size}`);
            console.log(`[WebSocket] Client Info:`, clientInfo);

            // Return connection context (available in subscription resolvers)
            return {
                clientId,
                authorization: connectionParams?.authorization
            };
        },
        onDisconnect: (webSocket, context) => {
            // Track disconnections
            if (context?.initPromise) {
                context.initPromise.then(ctx => {
                    const clientId = ctx?.clientId;
                    if (clientId && connectedClients.has(clientId)) {
                        const client = connectedClients.get(clientId);
                        const sessionDuration = (Date.now() - new Date(client.connectedAt).getTime()) / 1000;
                        connectedClients.delete(clientId);
                        console.log(`[WebSocket] ❌ Client #${clientId} disconnected. Total clients: ${connectedClients.size}`);
                        console.log(`[WebSocket] Session duration: ${sessionDuration.toFixed(2)}s`);
                    }
                }).catch(() => {
                    console.log(`[WebSocket] Client disconnected. Total clients: ${connectedClients.size}`);
                });
            } else {
                console.log(`[WebSocket] Client disconnected. Total clients: ${connectedClients.size}`);
            }
        }
    }
});

server.listen({ port: 4001 }).then(({ url, subscriptionsUrl }) => {
    console.log(`🚀 Mock Server ready at ${url}`);
    console.log(`🚀 Subscriptions ready at ${subscriptionsUrl}`);
});
