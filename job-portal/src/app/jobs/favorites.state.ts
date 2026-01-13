import { makeVar } from '@apollo/client/core';

export const favoritesVar = makeVar<string[]>([]);

export function toggleFavorite(jobId: string) {
    const currentFavorites = favoritesVar();
    if (currentFavorites.includes(jobId)) {
        favoritesVar(currentFavorites.filter(id => id !== jobId));
    } else {
        favoritesVar([...currentFavorites, jobId]);
    }
}
