import { NextRequest, NextResponse } from 'next/server';
import { importProviderServices } from '@/lib/providers/sync';
import { getAdminContext, canAccess } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

export async function POST(req: NextRequest) {
  try {
    // Check authorization (security)
    // The fetch call from the server action now passes the user's cookies,
    // so getAdminContext should work as expected.
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const body = await req.json();
    const { providerId, serviceIds, autoCreateCategories } = body;

    if (!providerId || !serviceIds || !Array.isArray(serviceIds)) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    console.log(`[ImportAPI] Starting background import for provider ${providerId}, services: ${serviceIds.length}, autoCreateCategories: ${autoCreateCategories}`);

    // Perform the import
    const importedCount = await importProviderServices(providerId, serviceIds, autoCreateCategories);

    console.log(`[ImportAPI] Background import completed. Imported ${importedCount} services.`);

    // Revalidate Miniapp cache
    revalidatePath('/api/miniapp/init');

    return NextResponse.json({ 
      success: true, 
      message: `Imported ${importedCount} services`,
      count: importedCount 
    });
  } catch (error: any) {
    console.error('[ImportAPI] Error during background import:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
