import { gql } from 'apollo-angular';

export const JOB_FRAGMENT = gql`
  fragment JobFields on Job {
    id
    title
    company
    location
    postedAt
    isFavorite @client
  }
`;

export const GET_JOBS = gql`
  query GetJobs($limit: Int, $offset: Int) {
    jobs(limit: $limit, offset: $offset) {
      ...JobFields
      description
      salary
    }
  }
  ${JOB_FRAGMENT}
`;

export const CREATE_JOB = gql`
  mutation CreateJob($input: JobInput!) {
    job: createJob(input: $input) {
      ...JobFields
      description
      salary
    }
  }
  ${JOB_FRAGMENT}

`;

export const JOB_ADDED = gql`
  subscription JobAdded {
    jobAdded {
      ...JobFields
      description
      salary
    }
  }
  ${JOB_FRAGMENT}
`;
