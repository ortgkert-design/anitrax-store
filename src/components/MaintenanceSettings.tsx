import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { maintenanceOptions } from '@/lib/maintenance-queries';
import { saveMaintenance } from '@/lib/maintenance.functions';

export function MaintenanceSettings() {
  const { data } = useSuspenseQuery(maintenanceOptions);
  const [enabled, setEnabled] = useState(data.enabled);
  const [message, setMessage] = useState(data.message);
  const [busy, setBusy] = useState(false);
  const save = useServerFn(saveMaintenance);
  const qc = useQueryClient();
  return <section className="max-w-2xl">
    <h2 className="font-heading text-2xl font-bold">Modo mantenimiento</h2>
    <p className="mt-2 text-sm text-muted-foreground">Estado actual: {data.enabled ? 'Activo · solo administradores' : 'Desactivado · tienda abierta'}</p>
    <form className="mt-6 space-y-6" onSubmit={async e => {
      e.preventDefault(); setBusy(true);
      try {
        await save({ data: { maintenance_enabled: enabled, maintenance_message: message } });
        await qc.invalidateQueries({ queryKey: ['maintenance'] });
        await qc.invalidateQueries({ queryKey: ['catalog'] });
        toast.success(enabled ? 'Mantenimiento activado' : 'Tienda abierta');
      } catch (e) { toast.error(e instanceof Error ? e.message : 'No se pudo guardar'); }
      finally { setBusy(false); }
    }}>
      <div className="flex items-center justify-between gap-4 border-y border-border py-4"><label htmlFor="maintenance-toggle" className="font-medium">Activar mantenimiento</label><Switch id="maintenance-toggle" checked={enabled} onCheckedChange={setEnabled} disabled={busy} /></div>
      <label className="field-label">Mensaje de mantenimiento<Textarea value={message} onChange={e => setMessage(e.target.value)} required maxLength={500} rows={4} disabled={busy} /></label>
      <Button disabled={busy || !message.trim()}>{busy ? 'Guardando…' : 'Guardar mantenimiento'}</Button>
    </form>
  </section>;
}