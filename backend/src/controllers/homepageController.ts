import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth';
import { homepageService, HomepageRequest } from '../services/homepageService';

const PINCODE_RE = /^\d{6}$/;

function parseBoundedNum(raw: unknown, min: number, max: number): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) return undefined;
  return n;
}

function parseReq(req: AuthenticatedRequest): HomepageRequest {
  const q = req.query;
  const rawPincode = typeof q.pincode === 'string' ? q.pincode.trim() : undefined;
  const pincode = rawPincode && PINCODE_RE.test(rawPincode) ? rawPincode : undefined;

  // Never trust an unauthenticated query userId; use verified JWT userId only.
  const userId =
    req.user?.userId && !req.user.isGuest && !req.user.isDemo ? req.user.userId : undefined;

  return {
    userId,
    pincode,
    lat: parseBoundedNum(q.lat, -90, 90),
    lon: parseBoundedNum(q.lon, -180, 180),
    tzOffsetMinutes: parseBoundedNum(q.tz, -840, 840),
  };
}

export async function getPersonalized(req: AuthenticatedRequest, res: Response): Promise<void> {
  res.json(await homepageService.personalized(parseReq(req)));
}

export async function getTrending(req: AuthenticatedRequest, res: Response): Promise<void> {
  res.json(await homepageService.trending(parseReq(req)));
}

export async function getHomepageSmartBundles(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.json(await homepageService.smartBundles());
}

export async function getHomepageFull(req: AuthenticatedRequest, res: Response): Promise<void> {
  res.json(await homepageService.full(parseReq(req)));
}
