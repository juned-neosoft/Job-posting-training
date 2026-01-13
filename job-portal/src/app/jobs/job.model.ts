export interface Job {
    id: string;
    title: string;
    company: string;
    description: string;
    location: string;
    salary?: number;
    postedAt: string;
    isFavorite?: boolean;
}

export interface GetJobsResponse {
    jobs: Job[];
}
