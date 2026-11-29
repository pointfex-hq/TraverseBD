import { NextRequest } from 'next/server';
import { verifyAdminSession } from '@backend/services/admin/admin-auth.service';
import { getAllAdminUsers, createAdminUser } from '@backend/services/admin/admin-users.service';
import { successResponse, errorResponse } from '@backend/utils/api-response';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  // Any authenticated active admin can view the admin directory
  const user = await verifyAdminSession(request);
  if (!user) {
    return errorResponse('Unauthorized: Administrator access required', 'UNAUTHORIZED', 401);
  }

  const users = await getAllAdminUsers();
  return successResponse({ users, currentUser: user });
}

export async function POST(request: NextRequest) {
  // Authenticated administrators can provision new staff accounts
  const user = await verifyAdminSession(request);
  if (!user) {
    return errorResponse('Unauthorized: Administrator access required', 'UNAUTHORIZED', 401);
  }

  const envAdminEmail = (process.env.ADMIN_EMAIL || 'admin@traversebd.com').trim().toLowerCase();
  const isSuper = user.role === 'SUPER_ADMIN' || user.email.toLowerCase() === envAdminEmail;
  if (!isSuper) {
    return errorResponse('Forbidden: Super Administrator authorization required', 'FORBIDDEN', 403);
  }

  try {
    const body = await request.json();
    if (!body.email || !body.name || !body.role) {
      return errorResponse('Email, name, and role are required', 'VALIDATION_ERROR', 400);
    }

    const created = await createAdminUser(body, user.email);
    return successResponse({ user: created }, 201);
  } catch (err: any) {
    return errorResponse(err.message || 'Failed to create admin user', 'INTERNAL_ERROR', 500);
  }
}
