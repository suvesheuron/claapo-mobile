import { api } from '../client';
import { Review } from '../../types/models';

export interface CreateReviewPayload {
  bookingId: string;
  rating: number;
  text?: string;
}

export async function createReview(data: CreateReviewPayload) {
  return api.post<Review>('/reviews', data);
}

export async function getReviewsForUser(userId: string) {
  const res = await api.get<{ items: Review[] }>(`/reviews/user/${userId}`);
  return res.items;
}

export async function getMyReviews() {
  const res = await api.get<{ items: Review[] }>('/reviews/my');
  return res.items;
}
