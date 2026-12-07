import { supabase } from '@/integrations/supabase/client';

const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];
const videoTypes = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];

export async function uploadStoreFile(file: File, folder: string, options?: { video?: boolean }) {
  const allowed = options?.video ? [...imageTypes, ...videoTypes] : imageTypes;
  const maxSize = options?.video ? 52428800 : 5242880;
  if (file.size > maxSize || !allowed.includes(file.type)) {
    throw new Error(options?.video
      ? 'Usa PNG, JPG, WebP, MP4, WebM, OGG o MOV de hasta 50 MB'
      : 'Usa PNG, JPG o WebP de hasta 5 MB');
  }
  const extension = file.type === 'video/quicktime' ? 'mov' : file.type.split('/')[1];
  const path = `${folder}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from('store-images').upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}

export function publicStoreImageUrl(path: string) {
  if (!path || path.startsWith('https://') || path.startsWith('/')) return path;
  return supabase.storage.from('store-images').getPublicUrl(path).data.publicUrl;
}
