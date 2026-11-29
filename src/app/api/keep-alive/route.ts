import { NextResponse } from 'next/server';
import { createServerClient } from '@backend/database/server';
import { getAdminClient } from '@backend/database/admin';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /api/keep-alive
 * Lightweight keep-alive endpoint invoked on a schedule by Vercel Cron
 * to prevent the Supabase database project from pausing due to inactivity.
 */
export async function GET() {
  const startedAt = Date.now();
  const supabase = getAdminClient() || createServerClient();

  if (!supabase) {
    return NextResponse.json(
      {
        success: false,
        error: 'Supabase client could not be initialized (missing environment variables)',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }

  try {
    // Perform a minimal, lightweight read query (limit 1) to touch the database
    const { data, error } = await supabase
      .from('site_settings')
      .select('key, updated_at')
      .limit(1);

    if (error) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          durationMs: Date.now() - startedAt,
          timestamp: new Date().toISOString(),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Supabase keep-alive ping successful',
      rowsRead: data?.length || 0,
      durationMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Unexpected error during keep-alive ping',
        durationMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
