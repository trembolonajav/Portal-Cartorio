import { ConferenceHistory, checkLabel, conferenceDate } from "@/components/ConferenceHistory";
import PreCadastroDialog from "@/components/conferencia/PreCadastroDialog";
import { useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Search, Check, AlertTriangle, X, Plus, Loader2, CheckCircle2, Camera, Trash2, PackagePlus } from "lucide-react";
import { inventoryApi } from "@/lib/inventory-api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useInventoryStore } from "@/features/inventory-map/store/useInventoryStore";
import type { Asset, AssetStatus, CheckResult, DivergenceType } from "@/features/inventory-map/types/inventoryMap.types";
import { toast } from "sonner";

const DIVERGENCIAS: { value: DivergenceType; label: string }[] = [
  { value: "WRONG_LOCATION", label: "Local diferente" },
  { value: "WRONG_OWNER", label: "Responsável diferente" },
  { value: "WRONG_DESCRIPTION", label: "Descrição incorreta" },
  { value: "NO_TAG", label: "Sem etiqueta" },
  { value: "DAMAGED", label: "Danificado" },
  { value: "DISPOSED_FOUND", label: "Baixado mas encontrado" },
  { value: "NEW_UNREGISTERED", label: "Novo / não cadastrado" },
];
const SITUACOES: { value: AssetStatus; label: string }[] = [
  { value: "ACTIVE", label: "Ativo" },
  { value: "IN_STOCK", label: "Em estoque" },
  { value: "MAINTENANCE", label: "Em manutenção" },
  { value: "INACTIVE", label: "Inativo" },
];

const resultDot = (r?: CheckResult) =>
  r === "FOUND" ? "#2F7A54" : r === "DIVERGENCE" ? "#A87413" : r === "NOT_FOUND" ? "#B4342B" : "#D8D3CA";

const ConferenciaEstacaoPage = () => {
  const navigate = useNavigate();
  const { stationId = "" } = useParams();
  const stations = useInventoryStore((s) => s.stations);
  const spaces = useInventoryStore((s) => s.spaces);
  const getAssetsForStation = useInventoryStore((s) => s.getAssetsForStation);
  const getEmployeeForStation = useInventoryStore((s) => s.getEmployeeForStation);
  const recordCheck = useInventoryStore((s) => s.recordCheck);
  const finalizeConference = useInventoryStore((s) => s.finalizeConference);
  const addAsset = useInventoryStore((s) => s.addAsset);
  const allAssets = useInventoryStore((s) => s.assets);
  const getStationForAsset = useInventoryStore((s) => s.getStationForAsset);

  const station = useMemo(() => stations.find((s) => s.id === stationId), [stations, stationId]);
  const departmentName = useMemo(() => spaces.find((sp) => sp.id === station?.spaceId)?.name, [spaces, station?.spaceId]);
  const assets = station ? getAssetsForStation(station.id) : [];
  const employee = station ? getEmployeeForStation(station.id) : null;

  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [finalizing, setFinalizing] = useState(false);

  const [divAsset, setDivAsset] = useState<Asset | null>(null);
  const [divType, setDivType] = useState<DivergenceType>("WRONG_LOCATION");
  const [divNote, setDivNote] = useState("");

  // Captura de fotos (provas) — compartilhada pelos diálogos de Encontrado e Divergência.
  const [foundAsset, setFoundAsset] = useState<Asset | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const triggerCamera = () => fileInputRef.current?.click();
  const onPickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) setPhotos((prev) => [...prev, ...files]);
    e.target.value = "";
  };
  const removePhoto = (idx: number) => setPhotos((prev) => prev.filter((_, i) => i !== idx));
  const uploadPhotos = async (checkId?: number) => {
    if (!checkId || photos.length === 0) return;
    for (const f of photos) {
      try { await inventoryApi.uploadCheckPhoto(checkId, f); }
      catch { toast.warning("Uma foto não pôde ser enviada."); }
    }
  };

  // Fluxo único "Adicionar patrimônio": digita o código -> existe? traz/vincula : cadastra.
  const [addOpen, setAddOpen] = useState(false);
  const [addMode, setAddMode] = useState<"lookup" | "create">("lookup");
  const [addQ, setAddQ] = useState("");
  const [trazerBusy, setTrazerBusy] = useState<string | null>(null);

  const emptyNovo = { assetCode: "", type: "", manufacturer: "", model: "", serialNumber: "", status: "ACTIVE" as AssetStatus, notes: "" };
  const [novo, setNovo] = useState(emptyNovo);
  const [savingNovo, setSavingNovo] = useState(false);
  const [preCadastroOpen, setPreCadastroOpen] = useState(false);

  if (!station) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 bg-paper p-6 text-muted-foreground">
        <p className="text-sm">Estação não encontrada.</p>
        <Button variant="outline" onClick={() => navigate("/conferencia")}>Voltar</Button>
      </div>
    );
  }

  const checked = assets.filter((a) => a.lastCheckResult).length;
  const total = assets.length;
  const pct = total ? Math.round((checked / total) * 100) : 0;
  const query = q.trim().toLowerCase();
  const list = assets.filter((a) => !query || a.assetCode.toLowerCase().includes(query) || a.description.toLowerCase().includes(query));

  const mark = async (asset: Asset, result: CheckResult) => {
    setBusyId(asset.id);
    try {
      const res = await recordCheck(asset.id, { result, stationId: station.id });
      if (res.ok) toast.success(result === "FOUND" ? `${asset.assetCode} encontrado` : `${asset.assetCode} · não localizado`);
      else toast.error(res.error || "Falha ao registrar");
    } finally { setBusyId(null); }
  };

  const openFound = (asset: Asset) => { setFoundAsset(asset); setPhotos([]); };
  const closeFound = () => { setFoundAsset(null); setPhotos([]); };
  const confirmFound = async () => {
    if (!foundAsset) return;
    if (photos.length === 0) { toast.error("Tire ao menos uma foto do item com a etiqueta do patrimônio."); return; }
    setUploading(true); setBusyId(foundAsset.id);
    try {
      const res = await recordCheck(foundAsset.id, { result: "FOUND", stationId: station.id });
      if (!res.ok) { toast.error(res.error || "Falha ao registrar"); return; }
      await uploadPhotos(res.checkId);
      toast.success(`${foundAsset.assetCode} encontrado${photos.length ? ` · ${photos.length} foto(s)` : ""}`);
      closeFound();
    } finally { setUploading(false); setBusyId(null); }
  };

  const confirmDivergence = async () => {
    if (!divAsset) return;
    if (photos.length === 0) { toast.error("Tire ao menos uma foto comprovando a divergência."); return; }
    setUploading(true); setBusyId(divAsset.id);
    try {
      const res = await recordCheck(divAsset.id, {
        result: "DIVERGENCE", divergenceType: divType, stationId: station.id,
        note: divNote.trim() || undefined,
      });
      if (!res.ok) { toast.error(res.error || "Falha ao registrar divergência"); return; }
      await uploadPhotos(res.checkId);
      toast.success(`Divergência registrada para ${divAsset.assetCode}${photos.length ? ` · ${photos.length} foto(s)` : ""}`);
      setDivAsset(null); setDivNote(""); setDivType("WRONG_LOCATION"); setPhotos([]);
    } finally { setUploading(false); setBusyId(null); }
  };

  const createNovo = async () => {
    if (!novo.assetCode.trim() || !novo.type.trim()) { toast.error("Informe ao menos código e categoria"); return; }
    if (photos.length === 0) { toast.error("Tire ao menos uma foto do item com a etiqueta do patrimônio."); return; }
    setSavingNovo(true);
    try {
      const description = [novo.type, novo.manufacturer, novo.model].map((s) => s.trim()).filter(Boolean).join(" ") || novo.type.trim();
      const id = await addAsset({
        assetCode: novo.assetCode.trim(), type: novo.type.trim(), description,
        manufacturer: novo.manufacturer.trim() || undefined, model: novo.model.trim() || undefined,
        serialNumber: novo.serialNumber.trim() || undefined, status: novo.status,
        notes: novo.notes.trim() || undefined,
      } as Omit<Asset, "id">);
      const check = await recordCheck(id, { result: "FOUND", stationId: station.id, registerMovement: true, note: "Cadastrado na conferência" });
      if (!check.ok) { toast.error(check.error || "Patrimônio criado, mas a conferência não foi salva. Busque o código para tentar novamente."); closeAdd(); return; }
      await uploadPhotos(check.checkId);
      toast.success(`${novo.assetCode.trim()} cadastrado e vinculado · ${photos.length} foto(s)`);
      closeAdd();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao cadastrar patrimônio");
    } finally { setSavingNovo(false); }
  };

  const addQuery = addQ.trim().toLowerCase();
  const trazerResults = addQuery
    ? allAssets
        .filter((a) => a.assetCode.toLowerCase().includes(addQuery) || a.description.toLowerCase().includes(addQuery))
        .filter((a) => getStationForAsset(a.id)?.id !== station.id && a.status !== "DISPOSED")
        .slice(0, 40)
    : [];
  const exactMatch = addQuery ? allAssets.find((a) => a.assetCode.trim().toLowerCase() === addQuery) : undefined;

  const openAdd = () => { setAddQ(""); setAddMode("lookup"); setNovo(emptyNovo); setPhotos([]); setAddOpen(true); };
  const goCreate = () => { setNovo({ ...emptyNovo, assetCode: addQ.trim() }); setAddMode("create"); };
  const closeAdd = () => { setAddOpen(false); setAddMode("lookup"); setAddQ(""); setNovo(emptyNovo); setPhotos([]); };

  // Trazer um patrimônio de outro local (ou sem local) para esta estação, registrando a movimentação.
  const bring = async (asset: Asset) => {
    if (photos.length === 0) { toast.error("Tire ao menos uma foto do item com a etiqueta do patrimônio."); return; }
    setTrazerBusy(asset.id);
    try {
      const cur = getStationForAsset(asset.id);
      const check = await recordCheck(asset.id, { result: "FOUND", stationId: station.id, registerMovement: true,
        note: cur ? `Local errado: transferido de ${cur.code} para ${station.code} na conferência` : "Incluído nesta estação na conferência" });
      if (!check.ok) { toast.error(check.error || "Falha ao salvar transferência e conferência"); return; }
      await uploadPhotos(check.checkId);
      toast.success(`${cur ? `${asset.assetCode} trazido de ${cur.code}` : `${asset.assetCode} vinculado`} · ${photos.length} foto(s)`);
      closeAdd();
    } finally { setTrazerBusy(null); }
  };

  // Apenas registrar que foi encontrado aqui mas pertence a outro local (sem mover).
  const noteElsewhere = async (asset: Asset) => {
    if (photos.length === 0) { toast.error("Tire ao menos uma foto comprovando a divergência."); return; }
    setTrazerBusy(asset.id);
    try {
      const cur = getStationForAsset(asset.id);
      const res = await recordCheck(asset.id, {
        result: "DIVERGENCE", divergenceType: "WRONG_LOCATION", stationId: station.id,
        note: cur ? `Encontrado em ${station.code}, cadastrado em ${cur.code}` : `Encontrado em ${station.code}, sem local no cadastro`,
      });
      if (res.ok) {
        await uploadPhotos(res.checkId);
        toast.success(`Divergência registrada para ${asset.assetCode} · ${photos.length} foto(s)`);
        closeAdd();
      }
      else toast.error(res.error || "Falha ao registrar");
    } finally { setTrazerBusy(null); }
  };

  const finalize = async () => {
    setFinalizing(true);
    try {
      await finalizeConference(station.id);
      toast.success(`${station.code} conferida`);
      navigate("/conferencia");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao finalizar");
    } finally { setFinalizing(false); }
  };

  const photoSection = (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs">Fotos (prova)</Label>
        <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-[12px]" onClick={triggerCamera}>
          <Camera className="h-4 w-4" />Tirar foto
        </Button>
      </div>
      {photos.length === 0 ? (
        <p className="text-[11px] font-medium text-brass">Foto obrigatória: fotografe o item e a etiqueta do patrimônio.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {photos.map((f, i) => (
            <div key={i} className="relative h-16 w-16 overflow-hidden rounded-md border border-border">
              <img src={URL.createObjectURL(f)} alt={`foto ${i + 1}`} className="h-full w-full object-cover" />
              <button type="button" onClick={() => removePhoto(i)} aria-label="Remover foto"
                className="absolute right-0 top-0 rounded-bl bg-black/60 p-0.5 text-white"><Trash2 className="h-3 w-3" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-paper pb-20">
      <input ref={fileInputRef} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={onPickPhoto} />
      <header className="sticky top-0 z-10 bg-primary px-3 py-3 text-white">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate("/conferencia")} className="rounded-md p-1.5 text-white/80 hover:bg-white/10"><ArrowLeft className="h-5 w-5" /></button>
          <div className="min-w-0 flex-1">
            <div className="num-mono text-[13px] font-semibold text-champagne">{station.departmentGeneral ? "Itens do departamento" : station.code}</div>
            <div className="truncate text-[12px] text-white/80">{station.departmentGeneral ? `${departmentName ?? station.name} · uso geral do setor` : employee?.fullName ?? (station.name !== station.code ? station.name : "sem responsável")}</div>
          </div>
          <div className="text-right text-[13px] font-semibold">{checked}/{total}</div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-champagne transition-all" style={{ width: `${pct}%` }} />
        </div>
      </header>

      <div className="sticky top-[76px] z-10 border-b border-border bg-card px-3 py-2">
        <div className="relative flex h-10 items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground/70" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} inputMode="search"
            placeholder="Buscar patrimônio (código ou descrição)" className="h-10 bg-paper-2 pl-9 text-sm" />
        </div>
      </div>

      <main className="flex-1 space-y-2 p-3">
        {station.lastConferenceAt && <p className="text-xs text-muted-foreground">Última finalização: {conferenceDate(station.lastConferenceAt)} · {station.lastConferenceBy}</p>}
        <details className="rounded-xl border bg-card p-3"><summary className="cursor-pointer text-sm font-semibold">Histórico de conferências e movimentações</summary>
          <ConferenceHistory stationId={station.id} revision={allAssets} movements />
        </details>
        {list.length === 0 && <p className="py-8 text-center text-sm italic text-muted-foreground">Nenhum patrimônio {query ? "encontrado" : "nesta estação"}.</p>}
        {list.map((a) => (
          <div key={a.id} className="rounded-xl border border-border bg-card p-3">
            <div className="flex items-start gap-2.5">
              <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: resultDot(a.lastCheckResult) }} />
              <div className="min-w-0 flex-1">
                <div className="num-mono text-[13px] font-semibold text-primary">{a.assetCode}</div>
                <div className="text-[12px] text-muted-foreground">{a.description}</div>
                <div className="mt-1 text-xs text-muted-foreground">{a.lastCheckResult ? `${checkLabel[a.lastCheckResult]} · ${conferenceDate(a.lastCheckAt)} · ${a.lastCheckBy ?? "Usuário não informado"}` : "Ainda não conferido"}</div>
              </div>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <button disabled={busyId === a.id} onClick={() => openFound(a)}
                className={`flex items-center justify-center gap-1 rounded-lg border py-2 text-[12px] font-medium ${a.lastCheckResult === "FOUND" ? "border-success bg-success/10 text-success" : "border-border text-ink active:bg-paper-2"}`}>
                <Check className="h-3.5 w-3.5" />Encontrado
              </button>
              <button disabled={busyId === a.id} onClick={() => { setDivAsset(a); setDivType("WRONG_LOCATION"); setDivNote(""); setPhotos([]); }}
                className={`flex items-center justify-center gap-1 rounded-lg border py-2 text-[12px] font-medium ${a.lastCheckResult === "DIVERGENCE" ? "border-brass bg-brass/10 text-brass" : "border-border text-ink active:bg-paper-2"}`}>
                <AlertTriangle className="h-3.5 w-3.5" />Divergência
              </button>
              <button disabled={busyId === a.id} onClick={() => mark(a, "NOT_FOUND")}
                className={`flex items-center justify-center gap-1 rounded-lg border py-2 text-[12px] font-medium ${a.lastCheckResult === "NOT_FOUND" ? "border-danger bg-danger/10 text-danger" : "border-border text-ink active:bg-paper-2"}`}>
                <X className="h-3.5 w-3.5" />Não achado
              </button>
            </div>
          </div>
        ))}

        <button onClick={openAdd}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brass/40 py-3 text-sm font-medium text-brass-ink active:bg-brass/[0.05]">
          <Plus className="h-4 w-4" />Adicionar patrimônio
        </button>
        <button onClick={() => setPreCadastroOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border py-3 text-sm font-medium text-muted-foreground active:bg-paper-2">
          <PackagePlus className="h-4 w-4" />{station.departmentGeneral ? "Item sem patrimônio do departamento" : "Item sem patrimônio nesta estação"}
        </button>
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-md border-t border-border bg-card p-3">
        <Button onClick={finalize} disabled={finalizing || !!busyId || savingNovo || !!trazerBusy} className="h-12 w-full text-base font-semibold">
          {finalizing ? <Loader2 className="h-5 w-5 animate-spin" /> : <><CheckCircle2 className="mr-2 h-5 w-5" />Finalizar estação · {checked}/{total}</>}
        </Button>
      </footer>

      {/* Divergência */}
      <Dialog open={!!divAsset} onOpenChange={(o) => !o && setDivAsset(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Divergência · {divAsset?.assetCode}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Tipo de divergência</Label>
              <Select value={divType} onValueChange={(v) => setDivType(v as DivergenceType)}>
                <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                <SelectContent>{DIVERGENCIAS.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Observação</Label>
              <Textarea value={divNote} onChange={(e) => setDivNote(e.target.value)} rows={2} placeholder="Detalhe a divergência (opcional)" />
            </div>
            {photoSection}
            <p className="text-[11px] text-muted-foreground">A divergência fica registrada sem mover o patrimônio. Para trazer um item que está em outro local para cá, use <strong>Trazer patrimônio</strong>.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => { setDivAsset(null); setPhotos([]); }} disabled={uploading}>Cancelar</Button>
            <Button size="sm" onClick={confirmDivergence} disabled={busyId === divAsset?.id || uploading || photos.length === 0}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Registrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Encontrado: confirma com foto do item + etiqueta */}
      <Dialog open={!!foundAsset} onOpenChange={(o) => !o && closeFound()}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Encontrado · {foundAsset?.assetCode}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-1">
            <p className="text-[12px] text-muted-foreground">{foundAsset?.description}</p>
            {photoSection}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={closeFound} disabled={uploading}>Cancelar</Button>
            <Button size="sm" onClick={confirmFound} disabled={uploading || photos.length === 0}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Check className="mr-1.5 h-4 w-4" />Confirmar encontrado</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {station.departmentGeneral && station.spaceId
        ? <PreCadastroDialog open={preCadastroOpen} onClose={() => setPreCadastroOpen(false)} department={{ id: station.spaceId, name: departmentName ?? station.name }} />
        : <PreCadastroDialog open={preCadastroOpen} onClose={() => setPreCadastroOpen(false)} station={{ id: station.id, code: station.code, name: station.name }} />}

      {/* Adicionar patrimônio: digita o código → existe (traz/vincula) ou cadastra novo */}
      <Dialog open={addOpen} onOpenChange={(o) => (o ? setAddOpen(true) : closeAdd())}>
        <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-sm">
          <DialogHeader><DialogTitle>{addMode === "create" ? "Cadastrar patrimônio" : "Adicionar patrimônio"} · {station.code}</DialogTitle></DialogHeader>

          {addMode === "lookup" ? (
            <>
              <div className="relative flex h-11 items-center">
                <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground/70" />
                <Input autoFocus inputMode="search" value={addQ} onChange={(e) => setAddQ(e.target.value)}
                  placeholder="Digite o código do patrimônio" className="h-11 pl-9 text-base" />
              </div>
              <div className="-mx-1 mt-2 flex-1 overflow-auto px-1">
                {!addQuery && <p className="py-6 text-center text-[12px] italic text-muted-foreground">Digite o número do patrimônio que você encontrou aqui. Se ele já existir, aparece para trazer/vincular; se não, você cadastra.</p>}
                {addQuery && trazerResults.length === 0 && !exactMatch && <p className="py-4 text-center text-[12px] italic text-muted-foreground">Nenhum patrimônio com esse código.</p>}
                {trazerResults.map((a) => {
                  const cur = getStationForAsset(a.id);
                  return (
                    <div key={a.id} className="border-b border-border/60 py-2.5 last:border-0">
                      <div className="num-mono text-[13px] font-semibold text-primary">{a.assetCode}</div>
                      <div className="text-[12px] text-muted-foreground">{a.description}</div>
                <div className="mt-1 text-xs text-muted-foreground">{a.lastCheckResult ? `${checkLabel[a.lastCheckResult]} · ${conferenceDate(a.lastCheckAt)} · ${a.lastCheckBy ?? "Usuário não informado"}` : "Ainda não conferido"}</div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">{cur ? `Está em ${cur.code} — será transferido para cá` : "Sem local no cadastro"}</div>
                      <div className="mt-1.5 flex gap-2">
                        <Button size="sm" className="h-8 flex-1 text-[12px]" disabled={trazerBusy === a.id || photos.length === 0} onClick={() => bring(a)}>
                          {cur ? "Trazer para esta estação" : "Vincular aqui"}
                        </Button>
                        {cur && (
                          <Button size="sm" variant="outline" className="h-8 text-[12px]" disabled={trazerBusy === a.id || photos.length === 0} onClick={() => noteElsewhere(a)}>
                            Só divergência
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {addQuery && (trazerResults.length > 0 || !exactMatch) && photoSection}
              {addQuery && !exactMatch && (
                <button onClick={goCreate}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-brass/40 py-2.5 text-[13px] font-medium text-brass-ink active:bg-brass/[0.05]">
                  <Plus className="h-4 w-4" />Não existe — cadastrar “{addQ.trim()}”
                </button>
              )}
            </>
          ) : (
            <>
              <div className="space-y-3 overflow-auto py-1">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label className="text-xs">Código *</Label><Input value={novo.assetCode} onChange={(e) => setNovo((f) => ({ ...f, assetCode: e.target.value }))} className="h-10" /></div>
                  <div className="space-y-1.5"><Label className="text-xs">Categoria *</Label><Input value={novo.type} onChange={(e) => setNovo((f) => ({ ...f, type: e.target.value }))} placeholder="Monitor, CPU…" className="h-10" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label className="text-xs">Fabricante</Label><Input value={novo.manufacturer} onChange={(e) => setNovo((f) => ({ ...f, manufacturer: e.target.value }))} className="h-10" /></div>
                  <div className="space-y-1.5"><Label className="text-xs">Modelo</Label><Input value={novo.model} onChange={(e) => setNovo((f) => ({ ...f, model: e.target.value }))} className="h-10" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label className="text-xs">Nº de série</Label><Input value={novo.serialNumber} onChange={(e) => setNovo((f) => ({ ...f, serialNumber: e.target.value }))} className="h-10" /></div>
                  <div className="space-y-1.5"><Label className="text-xs">Situação</Label>
                    <Select value={novo.status} onValueChange={(v) => setNovo((f) => ({ ...f, status: v as AssetStatus }))}>
                      <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                      <SelectContent>{SITUACOES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5"><Label className="text-xs">Observação</Label><Textarea value={novo.notes} onChange={(e) => setNovo((f) => ({ ...f, notes: e.target.value }))} rows={2} /></div>
                {photoSection}
              </div>
              <DialogFooter>
                <Button variant="outline" size="sm" onClick={() => setAddMode("lookup")}>Voltar</Button>
                <Button size="sm" onClick={createNovo} disabled={savingNovo || uploading || photos.length === 0}>{savingNovo ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cadastrar e vincular"}</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ConferenciaEstacaoPage;
