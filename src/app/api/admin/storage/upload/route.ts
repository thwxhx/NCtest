import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { data: actor } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!actor || actor.role !== 'admin') {
      return NextResponse.json({ error: 'Only admins can upload these assets.' }, { status: 403 });
    }

    const formData = await request.formData();
    const bucket = String(formData.get('bucket') || '');
    const file = formData.get('file') as File | null;

    if (bucket !== 'cr-avatars' && bucket !== 'meme-images') {
      return NextResponse.json({ error: 'Invalid bucket.' }, { status: 400 });
    }

    if (!file || file.size === 0) {
      return NextResponse.json({ error: 'File is required.' }, { status: 400 });
    }

    if (bucket === 'cr-avatars' && file.type !== 'image/png') {
      return NextResponse.json(
        { error: 'CR notification avatars must be transparent PNG images.' },
        { status: 400 }
      );
    }

    const allowedMemeTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (bucket === 'meme-images' && !allowedMemeTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Meme images must be PNG, JPEG, WebP, or GIF.' },
        { status: 400 }
      );
    }

    const maxBytes = bucket === 'cr-avatars' ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: `File size exceeds limit (${bucket === 'cr-avatars' ? '2MB' : '5MB'}).` },
        { status: 400 }
      );
    }

    const ext = file.name.split('.').pop() || 'png';
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const buffer = await file.arrayBuffer();

    const admin = createAdminClient();
    const { error: uploadError } = await admin.storage
      .from(bucket)
      .upload(path, buffer, { contentType: file.type, upsert: true });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 400 });
    }

    const { data: urlData } = admin.storage.from(bucket).getPublicUrl(path);

    return NextResponse.json({
      storage_path: path,
      public_url: urlData.publicUrl,
    });
  } catch (err) {
    console.error('POST /api/admin/storage/upload error:', err);
    return NextResponse.json({ error: 'Upload failed.' }, { status: 500 });
  }
}
