// import { Component } from '@angular/core';
// import { Apollo } from 'apollo-angular';
// import { ApolloServerErrorCode, CustomErrorCodes } from '../../core/graphql/error-handler';
// import { CREATE_JOB } from '../job.graphql';

// /**
//  * Example component demonstrating error handling with error codes
//  * This shows how to handle different error types on the client side
//  */
// @Component({
//     selector: 'app-error-handling-example',
//     template: `
//         <div class="error-handling-demo">
//             <h2>Error Handling Demo</h2>
            
//             <div class="test-buttons">
//                 <button (click)="testTitleTooShort()">Test: Title Too Short</button>
//                 <button (click)="testInvalidSalary()">Test: Invalid Salary</button>
//                 <button (click)="testDuplicateJob()">Test: Duplicate Job</button>
//                 <button (click)="testUnauthenticated()">Test: Unauthenticated</button>
//             </div>

//             <div *ngIf="errorMessage" class="error-display">
//                 <h3>Error Details:</h3>
//                 <p><strong>Message:</strong> {{ errorMessage }}</p>
//                 <p><strong>Code:</strong> {{ errorCode }}</p>
//                 <p *ngIf="errorExtensions"><strong>Extensions:</strong> {{ errorExtensions | json }}</p>
//             </div>
//         </div>
//     `,
//     styles: [`
//         .error-handling-demo {
//             padding: 20px;
//         }
//         .test-buttons {
//             display: flex;
//             gap: 10px;
//             margin: 20px 0;
//         }
//         .test-buttons button {
//             padding: 10px 15px;
//             background: #007bff;
//             color: white;
//             border: none;
//             border-radius: 4px;
//             cursor: pointer;
//         }
//         .test-buttons button:hover {
//             background: #0056b3;
//         }
//         .error-display {
//             background: #f8d7da;
//             border: 1px solid #f5c6cb;
//             color: #721c24;
//             padding: 15px;
//             border-radius: 4px;
//             margin-top: 20px;
//         }
//     `]
// })
// export class ErrorHandlingExampleComponent {
//     errorMessage: string = '';
//     errorCode: string = '';
//     errorExtensions: any = null;

//     constructor(private apollo: Apollo) { }

//     /**
//      * Test title too short error (custom error code)
//      */
//     testTitleTooShort() {
//         this.apollo.mutate({
//             mutation: CREATE_JOB,
//             variables: {
//                 input: {
//                     title: 'AB', // Too short!
//                     company: 'Test Company',
//                     location: 'Remote',
//                     description: 'Test description'
//                 }
//             }
//         }).subscribe({
//             next: (result) => {
//                 console.log('Success:', result);
//             },
//             error: (error) => {
//                 this.handleError(error);
//             }
//         });
//     }

//     /**
//      * Test invalid salary error (custom error code)
//      */
//     testInvalidSalary() {
//         this.apollo.mutate({
//             mutation: CREATE_JOB,
//             variables: {
//                 input: {
//                     title: 'Valid Title',
//                     company: 'Test Company',
//                     location: 'Remote',
//                     description: 'Test description',
//                     salary: -5000 // Negative salary!
//                 }
//             }
//         }).subscribe({
//             next: (result) => {
//                 console.log('Success:', result);
//             },
//             error: (error) => {
//                 this.handleError(error);
//             }
//         });
//     }

//     /**
//      * Test duplicate job error (custom error code)
//      */
//     testDuplicateJob() {
//         // First create a job
//         this.apollo.mutate({
//             mutation: CREATE_JOB,
//             variables: {
//                 input: {
//                     title: 'Unique Job Title',
//                     company: 'Unique Company',
//                     location: 'Remote',
//                     description: 'Test description'
//                 }
//             }
//         }).subscribe({
//             next: () => {
//                 // Then try to create the same job again
//                 this.apollo.mutate({
//                     mutation: CREATE_JOB,
//                     variables: {
//                         input: {
//                             title: 'Unique Job Title',
//                             company: 'Unique Company',
//                             location: 'Remote',
//                             description: 'Test description'
//                         }
//                     }
//                 }).subscribe({
//                     error: (error) => {
//                         this.handleError(error);
//                     }
//                 });
//             }
//         });
//     }

//     /**
//      * Test unauthenticated error (Apollo Server error code)
//      */
//     testUnauthenticated() {
//         // Clear the auth token to trigger authentication error
//         const originalToken = localStorage.getItem('auth_token');
//         localStorage.removeItem('auth_token');

//         this.apollo.mutate({
//             mutation: CREATE_JOB,
//             variables: {
//                 input: {
//                     title: 'Test Job',
//                     company: 'Test Company',
//                     location: 'Remote',
//                     description: 'Test description'
//                 }
//             }
//         }).subscribe({
//             next: (result) => {
//                 console.log('Success:', result);
//             },
//             error: (error) => {
//                 this.handleError(error);
//                 // Restore token
//                 if (originalToken) {
//                     localStorage.setItem('auth_token', originalToken);
//                 }
//             }
//         });
//     }

//     /**
//      * Handle errors based on error codes
//      */
//     private handleError(error: any) {
//         console.error('Error occurred:', error);

//         if (error.graphQLErrors && error.graphQLErrors.length > 0) {
//             const graphQLError = error.graphQLErrors[0];
//             const errorCode = graphQLError.extensions?.code;

//             this.errorMessage = graphQLError.message;
//             this.errorCode = errorCode || 'UNKNOWN';
//             this.errorExtensions = graphQLError.extensions;

//             // Handle different error codes
//             if (errorCode === ApolloServerErrorCode.GRAPHQL_PARSE_FAILED) {
//                 alert('❌ Syntax Error: The GraphQL query has syntax errors');
//             } else if (errorCode === ApolloServerErrorCode.GRAPHQL_VALIDATION_FAILED) {
//                 alert('❌ Validation Error: The query does not match the schema');
//             } else if (errorCode === ApolloServerErrorCode.UNAUTHENTICATED) {
//                 alert('⚠️ Please log in to continue');
//                 // Redirect to login page
//                 // this.router.navigate(['/login']);
//             } else if (errorCode === ApolloServerErrorCode.FORBIDDEN) {
//                 alert('⚠️ You do not have permission to perform this action');
//             } else if (errorCode === ApolloServerErrorCode.BAD_USER_INPUT) {
//                 alert(`⚠️ Validation Error: ${graphQLError.message}`);
//             } else if (errorCode === CustomErrorCodes.TITLE_TOO_SHORT) {
//                 const minLength = graphQLError.extensions?.minLength;
//                 alert(`⚠️ Title must be at least ${minLength} characters long`);
//             } else if (errorCode === CustomErrorCodes.INVALID_SALARY) {
//                 alert('⚠️ Salary must be a positive number');
//             } else if (errorCode === CustomErrorCodes.DUPLICATE_JOB) {
//                 const existingJobId = graphQLError.extensions?.existingJobId;
//                 alert(`⚠️ This job already exists (ID: ${existingJobId})`);
//             } else if (errorCode === CustomErrorCodes.DATABASE_ERROR) {
//                 alert('🔥 A database error occurred. Please try again later.');
//             } else if (errorCode === ApolloServerErrorCode.INTERNAL_SERVER_ERROR) {
//                 alert('🔥 An internal server error occurred. Please try again later.');
//             } else {
//                 alert(`❓ An unknown error occurred: ${graphQLError.message}`);
//             }
//         } else if (error.networkError) {
//             this.errorMessage = error.networkError.message;
//             this.errorCode = 'NETWORK_ERROR';
//             alert('🔥 Network error. Please check your connection.');
//         } else {
//             this.errorMessage = error.message || 'Unknown error';
//             this.errorCode = 'UNKNOWN';
//             alert('❓ An unexpected error occurred');
//         }
//     }
// }
