import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { avatarSchema } from '@/lib/commerce';
import { deleteAvatar, saveAvatar } from '@/lib/store.functions';
import { publicStoreImageUrl, uploadStoreFile } from '@/lib/store-upload';
import type { Database } from '@/integrations/supabase/types';

type Avatar = Database['public']['Tables']['profile_avatars']['Row'];

type Props = {
  avatars: Avatar[];
  refresh: () => Promise<void>;
};

export function AvatarCatalogEditor({ avatars, refresh }: Props) {
  const save = useServerFn(saveAvatar);
  const remove = useServerFn(deleteAvatar);
  const [editing, setEditing] = useState<Avatar | null>(null);
  const [busy, setBusy] = useState(false);

  const startNew = () => setEditing({
    id: crypto.randomUUID(),
    name: '',
    image_url: '',
    active: true,
    sort_order: avatars.length,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      const form = new FormData(event.currentTarget);
      let imageUrl = editing.image_url;
      const file = form.get('image');
      if (file instanceof File && file.size > 0) {
        imageUrl = publicStoreImageUrl(await uploadStoreFile(file, 'avatars'));
      }
      if (!imageUrl) throw new Error('Selecciona una imagen para el avatar');
      await save({ data: avatarSchema.parse({
        id: editing.id,
        name: String(form.get('name') ?? ''),
        image_url: imageUrl,
        active: form.get('active') === 'on',
        sort_order: Number(form.get('order') ?? 0),
      }) });
      await refresh();
      setEditing(null);
      toast.success('Avatar guardado');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo guardar el avatar');
    } finally {
      setBusy(false);
    }
  };

  const removeItem = async (avatar: Avatar) => {
    if (!window.confirm(`¿Eliminar el avatar “${avatar.name}”? Los perfiles que lo usen quedarán con el avatar predeterminado.`)) return;
    setBusy(true);
    try {
      await remove({ data: { id: avatar.id } });
      await refresh();
      toast.success('Avatar eliminado');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo eliminar el avatar');
    } finally {
      setBusy(false);
    }
  };

  return <section className="space-y-5" aria-label="Catálogo de avatares">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Catálogo de perfiles</p>
        <h2 className="font-heading text-2xl font-bold">Avatares</h2>
        <p className="mt-1 text-sm text-muted-foreground">Los clientes solo verán avatares activos. La imagen elegida también aparecerá en POINTS y referidos.</p>
      </div>
      <Button onClick={startNew}><Plus className="mr-2 h-4 w-4" />Agregar avatar</Button>
    </div>

    {editing && <form className="rounded-xl border border-primary/40 bg-card p-4 shadow-sm" onSubmit={submit}>
      <div className="mb-4 flex items-center justify-between gap-3"><h3 className="font-heading text-lg font-bold">{editing.name ? 'Editar avatar' : 'Nuevo avatar'}</h3><Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button></div>
      <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
        <div className="grid h-28 w-28 place-items-center overflow-hidden rounded-2xl border border-border bg-muted/30">
          {editing.image_url ? <img src={editing.image_url} alt="Vista previa del avatar" className="h-full w-full object-cover" /> : <Upload className="h-7 w-7 text-muted-foreground" />}
        </div>
        <div className="space-y-3">
          <label className="field-label">Nombre<Input name="name" required minLength={1} maxLength={80} defaultValue={editing.name} placeholder="Ej. Dragón neón" /></label>
          <label className="field-label">Imagen PNG, JPG o WebP<Input name="image" type="file" accept="image/png,image/jpeg,image/webp" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="field-label">Orden<Input name="order" type="number" step="1" defaultValue={editing.sort_order} /></label>
            <label className="flex items-end gap-2 pb-2 text-sm"><input name="active" type="checkbox" defaultChecked={editing.active} /> Avatar activo</label>
          </div>
        </div>
      </div>
      <Button className="mt-4" disabled={busy}>{busy ? 'Guardando…' : 'Guardar avatar'}</Button>
    </form>}

    {avatars.length === 0 && !editing && <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Todavía no hay avatares. Agrega el primero para que los clientes puedan elegirlo.</div>}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {avatars.map((avatar) => <article key={avatar.id} className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="aspect-square bg-muted/20"><img src={avatar.image_url} alt={avatar.name} className="h-full w-full object-cover" /></div>
        <div className="space-y-2 p-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="truncate font-semibold">{avatar.name}</h3><p className="text-xs text-muted-foreground">Orden {avatar.sort_order}</p></div><span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${avatar.active ? 'border-primary/40 text-primary' : 'border-border text-muted-foreground'}`}>{avatar.active ? 'Activo' : 'Pausado'}</span></div><div className="flex gap-2"><Button className="flex-1" size="sm" variant="outline" onClick={() => setEditing(avatar)}><Pencil className="mr-1.5 h-3.5 w-3.5" />Editar</Button><Button size="sm" variant="ghost" aria-label={`Eliminar ${avatar.name}`} disabled={busy} onClick={() => removeItem(avatar)}><Trash2 className="h-4 w-4 text-destructive" /></Button></div></div>
      </article>)}
    </div>
  </section>;
}
