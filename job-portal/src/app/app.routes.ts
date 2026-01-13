import { Routes } from '@angular/router';
import { JobListComponent } from './jobs/components/job-list/job-list.component';
import { JobCreateComponent } from './jobs/components/job-create/job-create.component';
import { LoginComponent } from './auth/components/login/login.component';

export const routes: Routes = [
    { path: '', redirectTo: 'jobs', pathMatch: 'full' },
    { path: 'login', component: LoginComponent },
    { path: 'jobs/new', component: JobCreateComponent },  // More specific route first
    { path: 'jobs', component: JobListComponent }
];
