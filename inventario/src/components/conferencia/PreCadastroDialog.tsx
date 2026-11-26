import { useRef, useState } from "react";
import { Camera, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { inventoryApi, type ApiUnregisteredStockItem } from "@/lib/inventory-api";

/*
 * Pré-cadastro de item sem patrimônio no sistema (código provisório PEND-xxxxx).
 * Usado na conferência do Estoque TI e na conferência de qualquer estação: quando vem
 * de uma estação, o local já vai junto e, ao vincular o patrimônio definitivo, ele
 * entra direto nessa estação.
 */

interface Props {
  open: boolean;
  onClose: () => void;
  /** Estação onde o item foi encontrado (item de uma estação). */
  station?: { id: string; code: string; name?: string };
  /** Departamento do item de uso geral (sem estação nem pessoa). */
  department?: { id: string; name: string };
  defaultType?: string;
  onCreated?: (item: ApiUnregisteredStockItem) => void;
}

const PreCadastroDialog = ({ open, onClose, station, department, defaultType = "", onCreated }: Props) => {
  const local = !!station || !!department;
  const [type, setType] = useState(defaultType);
  const [description, setDescription] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [model, setModel] = useState("");
  const [serial, setSerial] = useState("");
  const [tagNumber, setTagNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [conditionGrade, setConditionGrade] = useState("FAIR");
  const [functionalStatus, setFunctionalStatus] = useState("WORKING");
  const [conditionNotes, setConditionNotes] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setType(defaultType); setDescription(""); setManufacturer(""); setModel(""); setSerial("");
    setTagNumber(""); setNotes(""); setConditionGrade("FAIR"); setFunctionalStatus("WORKING");
    setConditionNotes(""); setPhotos([]);
  };
  const close = () => { if (saving) return; reset(); onClose(); };

  const onPickPhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length) setPhotos((current) => [...current, ...files]);
    event.target.value = "";
  };

  const ready = !!type.trim() && !!description.trim() && !!conditionNotes.trim() && photos.length > 0;

  const save = async () => {
    if (!ready) return;
    setSaving(true);
    let createdCode: string | null = null;
    try {
      const item = await inventoryApi.createUnregisteredStockItem({
        type: type.trim(),
        description: description.trim(),
        manufacturer: manufacturer.trim() || undefined,
        model: model.trim() || undefined,
        serialNumber: serial.trim() || undefined,
        notes: notes.trim() || undefined,
        conditionGrade,
        functionalStatus,
        conditionNotes: conditionNotes.trim(),
        stationId: station ? Number(station.id) : undefined,
        spaceId: !station && department ? Number(department.id) : undefined,
        tagNumber: tagNumber.trim() || undefined,
      });
      createdCode = item.provisionalCode;
      for (const photo of photos) await inventoryApi.uploadUnregisteredStockItemPhoto(item.id, photo);
      toast.success(`${item.provisionalCode} enviado para Conferências · ${photos.length} foto(s)`);
      reset();
      onClose();
      onCreated?.(item);
    } catch (error) {
      if (createdCode) {
        // O pré-cadastro já existe: manter o formulário aberto geraria duplicidade ao reenviar.
        reset();
        onClose();
        toast.error(`${createdCode} foi salvo, mas houve falha no envio das fotos. Complete em Conferências.`);
      } else {
        toast.error(error instanceof Error ? error.message : "Falha ao salvar item sem cadastro");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !value && close()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-sm">
        <input ref={fileInputRef} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={onPickPhoto} />
        <DialogHeader><DialogTitle>Novo item sem cadastro{station ? ` · ${station.code}` : department ? ` · ${department.name}` : ""}</DialogTitle></DialogHeader>
        <p className="text-[11px] text-muted-foreground">
          Será criado um código provisório. Nenhum número patrimonial será inventado.
          {station && " O local vai junto: quando o patrimônio for vinculado, ele entra nesta estação."}
          {!station && department && " Item de uso do próprio departamento (não é de uma pessoa nem de uma estação)."}
        </p>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5"><Label className="text-xs">Tipo *</Label><Input value={type} onChange={(event) => setType(event.target.value)} placeholder={local ? "Mobiliário" : "Teclado"} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Descrição *</Label><Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder={local ? "Banco de espera 3 lugares" : "Teclado USB preto"} /></div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Número da plaqueta</Label>
            <Input value={tagNumber} onChange={(event) => setTagNumber(event.target.value)} inputMode="numeric" placeholder="Deixe em branco se não tiver plaqueta" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5"><Label className="text-xs">Fabricante</Label><Input value={manufacturer} onChange={(event) => setManufacturer(event.target.value)} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Modelo</Label><Input value={model} onChange={(event) => setModel(event.target.value)} /></div>
          </div>
          <div className="space-y-1.5"><Label className="text-xs">Número de série</Label><Input value={serial} onChange={(event) => setSerial(event.target.value)} /></div>
          <div className="space-y-1.5"><Label className="text-xs">Observações</Label><Textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} placeholder="Estado, defeitos, etiqueta apagada..." /></div>

          <div className="space-y-3 rounded-lg border border-border bg-paper-2 p-2.5">
            <div className="text-xs font-semibold text-primary">Avaliação do item</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Funcionamento *</Label>
                <Select value={functionalStatus} onValueChange={setFunctionalStatus}>
                  <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WORKING">Totalmente funcional</SelectItem>
                    <SelectItem value="PARTIALLY_WORKING">Parcialmente funcional</SelectItem>
                    <SelectItem value="NOT_WORKING">Não funcional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Estado físico *</Label>
                <Select value={conditionGrade} onValueChange={setConditionGrade}>
                  <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GOOD">Bom</SelectItem>
                    <SelectItem value="FAIR">Regular</SelectItem>
                    <SelectItem value="POOR">Ruim</SelectItem>
                    <SelectItem value="UNSERVICEABLE">Inservível</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Justificativa do teste *</Label>
              <Textarea value={conditionNotes} onChange={(event) => setConditionNotes(event.target.value)} rows={3} placeholder="Ex.: todas as teclas funcionam, porém A/S/D estão desgastadas." />
              {!conditionNotes.trim() && <p className="text-[11px] font-medium text-brass">Descreva o que foi testado e qualquer desgaste ou defeito observado.</p>}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Fotos (prova)</Label>
              <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-[12px]" onClick={() => fileInputRef.current?.click()}>
                <Camera className="h-4 w-4" />Tirar foto
              </Button>
            </div>
            {photos.length === 0 ? <p className="text-[11px] font-medium text-brass">Foto obrigatória: o item inteiro e a plaqueta, se tiver.</p> : (
              <div className="flex flex-wrap gap-2">
                {photos.map((photo, index) => (
                  <div key={`${photo.name}-${index}`} className="relative h-16 w-16 overflow-hidden rounded-md border border-border">
                    <img src={URL.createObjectURL(photo)} alt={`foto ${index + 1}`} className="h-full w-full object-cover" />
                    <button type="button" onClick={() => setPhotos((current) => current.filter((_, i) => i !== index))} aria-label="Remover foto" className="absolute right-0 top-0 rounded-bl bg-black/60 p-0.5 text-white">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={close} disabled={saving}>Cancelar</Button>
          <Button size="sm" onClick={() => void save()} disabled={saving || !ready}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="mr-1 h-4 w-4" />Salvar pendente</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PreCadastroDialog;
