import { gql } from 'apollo-angular';

export const LOGIN_MUTATION = gql`
  mutation Login($username: String!, $password: String!) {
    login(username: $username, password: $password) {
      token
      user {
        id
        username
        email
      }
    }
  }
`;

export const CURRENT_USER_QUERY = gql`
  query Me {
    me {
      id
      username
      email
    }
  }
`;
