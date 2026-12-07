import { NextRequest, NextResponse } from 'next/server';
import {
  buildClearSessionCookieHeader,
  isRequestHttps,
} from '../../../../lib/auth';

export async function POST(req: NextRequest) {
  const isHttps = isRequestHttps(req.headers, req.url);
  const res = NextResponse.json({ ok: true });
  res.headers.append('Set-Cookie', buildClearSessionCookieHeader(isHttps));
  return res;
}
