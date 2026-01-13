import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { JobService } from '../../job.service';

@Component({
    selector: 'app-job-create',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './job-create.component.html',
    styleUrls: ['./job-create.component.css']
})
export class JobCreateComponent {
    job: any = {
        title: '',
        company: '',
        description: '',
        location: '',
        salary: null
    };
    loading = false;
    error: any = null;

    constructor(private jobService: JobService, private router: Router) { }

    onSubmit() {
        this.loading = true;
        this.error = null;

        // Simple validation
        if (!this.job.title || !this.job.company) {
            this.error = { message: 'Title and Company are required' };
            this.loading = false;
            return;
        }

        this.jobService.createJob(this.job).subscribe({
            next: (res) => {
                this.loading = false;
                this.router.navigate(['/jobs']);
            },
            error: (err) => {
                this.loading = false;
                this.error = err;
                console.error('Error creating job', err);
            }
        });
    }
}
