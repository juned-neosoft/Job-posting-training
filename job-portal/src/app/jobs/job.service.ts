import { Injectable } from '@angular/core';
import { Apollo, QueryRef } from 'apollo-angular';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { GET_JOBS, CREATE_JOB, JOB_ADDED, JOB_FRAGMENT } from './job.graphql';
import { GetJobsResponse, Job } from './job.model';

@Injectable({
    providedIn: 'root'
})
export class JobService {
    constructor(private apollo: Apollo) { }

    getJobsQuery(limit: number = 10, offset: number = 0): QueryRef<GetJobsResponse> {
        return this.apollo.watchQuery<GetJobsResponse>({
            query: GET_JOBS,
            variables: {
                limit,
                offset
            }
        });
    }

    createJob(input: Partial<Job>): Observable<Job> {
        return this.apollo.mutate({
            mutation: CREATE_JOB,
            variables: {
                input
            },
            update: (cache, { data }: any) => {
                if (!data || !data.job) return;
                const newJob = data.job;

                cache.modify({
                    fields: {
                        jobs(existingJobRefs = []) {
                            const newJobRef = cache.writeFragment({
                                data: newJob,
                                fragment: JOB_FRAGMENT,
                                fragmentName: 'JobFields'
                            });
                            return [newJobRef, ...existingJobRefs];
                        }
                    }
                });
            }
        }).pipe(
            map((result: any) => result.data.job)
        );
    }

    subscribeToNewJobs(queryRef: QueryRef<GetJobsResponse>) {
        queryRef.subscribeToMore({
            document: JOB_ADDED,
            updateQuery: (prev: any, { subscriptionData }: any) => {
                if (!subscriptionData.data) {
                    return prev;
                }
                const newJob = subscriptionData.data.jobAdded;

                return {
                    ...prev,
                    jobs: [newJob, ...prev.jobs]
                };
            }
        });
    }
}
