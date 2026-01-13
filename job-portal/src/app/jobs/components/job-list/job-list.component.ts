import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { QueryRef } from 'apollo-angular';
import { Job, GetJobsResponse } from '../../job.model';
import { JobService } from '../../job.service';
import { toggleFavorite } from '../../favorites.state';

@Component({
    selector: 'app-job-list',
    standalone: true,
    imports: [CommonModule, RouterModule],
    templateUrl: './job-list.component.html',
    styleUrls: ['./job-list.component.css']
})
export class JobListComponent implements OnInit {
    jobs$: Observable<Job[]> | undefined;
    loading: boolean = true;
    error: any;
    private queryRef: QueryRef<GetJobsResponse> | undefined; // Fix: Explicit Type
    private offset = 0;
    private limit = 10;

    constructor(private jobService: JobService) { }

    ngOnInit(): void {
        this.queryRef = this.jobService.getJobsQuery(this.limit, this.offset);
        this.jobs$ = this.queryRef.valueChanges.pipe(
            map((result) => {
                this.loading = result.loading;
                return (result.data?.jobs ?? []) as Job[];
            }),
            catchError((err: any) => {
                this.loading = false;
                this.error = err;
                console.error('Error fetching jobs:', err);
                return of([]);
            })
        );

        if (this.queryRef) {
            this.jobService.subscribeToNewJobs(this.queryRef);
        }
    }

    loadMore() {
        this.offset += this.limit;
        this.queryRef?.fetchMore({
            variables: {
                offset: this.offset
            }
        });
    }

    toggleFav(id: string) {
        toggleFavorite(id);
    }
}
