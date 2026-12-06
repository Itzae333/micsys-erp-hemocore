import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const response = NextResponse.redirect(new URL('/login', origin));
  response.cookies.delete('refresh_token');
  return response;
}
