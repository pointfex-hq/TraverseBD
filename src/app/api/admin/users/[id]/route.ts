import { NextRequest } from 'next/server';
import { verifyAdminSession } from '@backend/services/admin/admin-auth.service';
import {
  updateAdminUserProfile,
  updateAdminUserRole,
  toggleAdminUserStatus,
  deleteAdminUser,
} from '@backend/services/admin/admin-users.service';
import { successResponse, errorResponse } from '@backend/utils/api-response';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const user = await verifyAdminSession(request);
  if (!user) {
    return errorResponse('Unauthorized: Administrator access required', 'UNAUTHORIZED', 401);
  }

  const { id } = await params;
  if (id !== user.id && user.role !== 'SUPER_ADMIN') {
    return errorResponse('Forbidden: Only Super Administrator can modify other staff accounts', 'FORBIDDEN', 403);
  }
  try {
    const body = await request.json();
    if (body.name || body.email || body.password) {
      const updated = updateAdminUserProfile(id, { name: body.name, email: body.email, role: body.role, password: body.password }, user.email);
      if (!updated) return errorResponse('User not found', 'NOT_FOUND', 404);
      return successResponse({ user: updated });
    }

    if (body.role) {
      const updated = updateAdminUserRole(id, body.role, user.email);
      if (!updated) return errorResponse('User not found', 'NOT_FOUND', 404);
      return successResponse({ user: updated });
    }

    if (body.toggleStatus) {
      const updated = toggleAdminUserStatus(id, user.email);
      if (!updated) return errorResponse('User not found', 'NOT_FOUND', 404);
      return successResponse({ user: updated });
    }

    return errorResponse('Invalid update request', 'BAD_REQUEST', 400);
  } catch (err: any) {
    return errorResponse(err.message || 'Failed to update user', 'INTERNAL_ERROR', 500);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const user = await verifyAdminSession(request);
  if (!user) {
    return errorResponse('Unauthorized: Administrator access required', 'UNAUTHORIZED', 401);
  }

  const { id } = await params;
  if (id === user.id) {
    return errorResponse('Cannot delete your own super admin account', 'BAD_REQUEST', 400);
  }

  const deleted = deleteAdminUser(id, user.email);
  if (!deleted) {
    return errorResponse('User not found', 'NOT_FOUND', 404);
  }

  return successResponse({ message: 'Admin user deleted successfully' });
}
