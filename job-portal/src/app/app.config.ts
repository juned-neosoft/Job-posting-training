import { ApplicationConfig, provideZoneChangeDetection, inject } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideApollo } from 'apollo-angular';
import { HttpLink } from 'apollo-angular/http';
import { InMemoryCache, split, ApolloLink } from '@apollo/client/core';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { createClient } from 'graphql-ws';
import { createPersistedQueryLink } from '@apollo/client/link/persisted-queries';
import { sha256 } from 'crypto-hash';
import { getMainDefinition } from '@apollo/client/utilities';
import { authInterceptor } from './core/auth.interceptor';
import { favoritesVar } from './jobs/favorites.state';
import { errorLink } from './core/graphql/error-handler';
import { cacheConfig } from './core/graphql/cache-policies';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideApollo(() => {
      const httpLink = inject(HttpLink);

      // Create HTTP link for queries and mutations
      const http = httpLink.create({
        uri: 'http://localhost:4000/graphql',
      });

      // Create WebSocket link for subscriptions
      const ws = new GraphQLWsLink(createClient({
        url: 'ws://localhost:4000/graphql',
        connectionParams: () => {
          // Get token from localStorage for WebSocket authentication
          const token = localStorage.getItem('auth_token');
          return {
            authorization: token ? `Bearer ${token}` : '',
          };
        },
        // Reconnect on connection loss
        shouldRetry: () => true,
        retryAttempts: 5,
        retryWait: (retries) => {
          // Exponential backoff
          return new Promise((resolve) => {
            setTimeout(resolve, Math.min(1000 * Math.pow(2, retries), 10000));
          });
        },
      }));


      // Create persisted query link for APQ (auth handled by HTTP interceptor)
      const httpLinkWithAPQ = createPersistedQueryLink({
        sha256,
        useGETForHashedQueries: true, // Use GET for persisted queries
      }).concat(http);


      // Split link: use WebSocket for subscriptions, HTTP for queries/mutations
      const splitLink = split(
        ({ query }) => {
          const definition = getMainDefinition(query);
          return (
            definition.kind === 'OperationDefinition' &&
            definition.operation === 'subscription'
          );
        },
        ws,
        httpLinkWithAPQ
      );

      // Combine error link with split link
      const link = ApolloLink.from([
        errorLink,
        splitLink,
      ]);

      return {
        link,
        cache: new InMemoryCache({
          ...cacheConfig,
          typePolicies: {
            ...cacheConfig.typePolicies,
            Job: {
              ...cacheConfig.typePolicies?.['Job'],
              fields: {
                ...cacheConfig.typePolicies?.['Job']?.fields,
                isFavorite: {
                  read(_, { readField }) {
                    const jobId = readField('id') as string;
                    return favoritesVar().includes(jobId);
                  },
                },
              },
            },
          },
        }),
        // Default options for queries, mutations, and watchQuery
        defaultOptions: {
          watchQuery: {
            fetchPolicy: 'cache-and-network',
            errorPolicy: 'all',
          },
          query: {
            fetchPolicy: 'network-only',
            errorPolicy: 'all',
          },
          mutate: {
            errorPolicy: 'all',
          },
        },
      };
    }),
  ],
};
