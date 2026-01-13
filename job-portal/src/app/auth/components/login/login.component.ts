import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Apollo } from 'apollo-angular';
import { LOGIN_MUTATION } from '../../auth.graphql';
import { AuthService } from '../../../core/auth.service';

@Component({
    selector: 'app-login',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterModule],
    templateUrl: './login.component.html',
    styleUrls: ['./login.component.css']
})
export class LoginComponent {
    credentials = {
        username: '',
        password: ''
    };
    loading = false;
    error: string | null = null;

    constructor(
        private apollo: Apollo,
        private router: Router,
        private authService: AuthService
    ) { }

    onSubmit() {
        this.loading = true;
        this.error = null;

        this.apollo.mutate({
            mutation: LOGIN_MUTATION,
            variables: this.credentials
        }).subscribe({
            next: (result: any) => {
                this.loading = false;
                if (result.data?.login) {
                    const { token } = result.data.login;
                    this.authService.login(token);
                }
            },
            error: (err) => {
                this.loading = false;
                this.error = err.message || 'Login failed. Please check your credentials.';
            }
        });
    }
}
