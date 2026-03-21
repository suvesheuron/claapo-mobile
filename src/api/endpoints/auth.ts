import { api } from '../client';

export async function loginApi(email: string, password: string) {
  return api.post<{ accessToken: string; refreshToken: string; expiresIn: number }>('/auth/login', { email, password });
}

export async function registerIndividual(data: { email: string; phone: string; password: string }) {
  return api.post('/auth/register/individual', data);
}

export async function registerCompany(data: { email: string; phone: string; password: string; gstNumber?: string }) {
  return api.post('/auth/register/company', data);
}

export async function registerVendor(data: { email: string; phone: string; password: string }) {
  return api.post('/auth/register/vendor', data);
}

export async function sendOtp(phone: string) {
  return api.post('/auth/otp/send', { phone });
}

export async function verifyOtp(phone: string, otp: string) {
  return api.post<{ accessToken: string; refreshToken: string }>('/auth/otp/verify', { phone, otp });
}

export async function refreshTokenApi(refreshToken: string) {
  return api.post<{ accessToken: string; refreshToken: string; expiresIn: number }>('/auth/refresh', { refreshToken });
}
