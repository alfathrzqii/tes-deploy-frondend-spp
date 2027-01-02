import type React from "react";
import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { api } from "@/lib/api";
import ModalDialog from "@/components/ModalDialog";
import {
  Plus,
  Edit2,
  Trash2,
  DollarSign,
  AlertCircle,
  X,
  CheckCircle2,
  Settings,
  Layers,
  Sparkles
} from "lucide-react";

interface SppTariff {
  id: number;
  schoolUnitId: number;
  enrollmentYear: number;
  amount: number;
  developmentFee?: number;
  reRegistrationFee?: number;
  uniformFee?: number;
}

interface ExtraEquipmentTariff {
  id: number;
  schoolUnitId: number;
  enrollmentYear: number;
  level: string; // "KB", "A", or "B"
  equipmentFeeNew: number;
  extracurricularFeeNew: number;
  equipmentFeePromotion: number;
  extracurricularFeePromotion: number;
  equipmentFeeRepeat: number;
  extracurricularFeeRepeat: number;
  equipmentFee: number;
  extracurricularFee: number;
}

interface SdExtracurricular {
  id: number;
  name: string;
  fee: number;
}

interface FulldayTariff {
  id: number;
  schoolUnitId: number;
  enrollmentYear: number;
  monthlyFee: number;
}

const SCHOOL_UNITS = [
  { id: 1, name: "KB" },
  { id: 2, name: "RA" },
  { id: 3, name: "SD" },
  { id: 4, name: "TPA" },
];

export default function SppTariffsPage() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<"spp" | "extra" | "sd-extra" | "fullday">("spp");
  
  // SppTariff States
  const [tariffs, setTariffs] = useState<SppTariff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // ExtraEquipmentTariff States
  const [extraTariffs, setExtraTariffs] = useState<ExtraEquipmentTariff[]>([]);
  const [extraLoading, setExtraLoading] = useState(false);

  // SdExtracurricular States
  const [sdExtras, setSdExtras] = useState<SdExtracurricular[]>([]);
  const [sdLoading, setSdLoading] = useState(false);

  // FulldayTariff States
  const [fulldayTariffs, setFulldayTariffs] = useState<FulldayTariff[]>([]);
  const [fulldayLoading, setFulldayLoading] = useState(false);

  // Main Tariff Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [selectedTariff, setSelectedTariff] = useState<SppTariff | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  // Main Tariff Form Fields
  const [formUnitId, setFormUnitId] = useState<number>(1);
  const [formYear, setFormYear] = useState<number>(new Date().getFullYear());
  const [formAmount, setFormAmount] = useState<string>("");
  const [formDevelopmentFee, setFormDevelopmentFee] = useState<string>("");
  const [formReRegistrationFee, setFormReRegistrationFee] = useState<string>("");
  const [formUniformFee, setFormUniformFee] = useState<string>("");

  // Extra Tariff Modal State
  const [isExtraModalOpen, setIsExtraModalOpen] = useState(false);
  const [extraModalMode, setExtraModalMode] = useState<"create" | "edit">("create");
  const [selectedExtraTariff, setSelectedExtraTariff] = useState<ExtraEquipmentTariff | null>(null);

  // Extra Tariff Form Fields (6 split categories + fallback)
  const [formExtraUnitId, setFormExtraUnitId] = useState<number>(1);
  const [formExtraYear, setFormExtraYear] = useState<number>(new Date().getFullYear());
  const [formExtraLevel, setFormExtraLevel] = useState<string>("KB");
  
  const [formExtraEquipmentFeeNew, setFormExtraEquipmentFeeNew] = useState<string>("");
  const [formExtraExtracurricularFeeNew, setFormExtraExtracurricularFeeNew] = useState<string>("");
  
  const [formExtraEquipmentFeePromotion, setFormExtraEquipmentFeePromotion] = useState<string>("");
  const [formExtraExtracurricularFeePromotion, setFormExtraExtracurricularFeePromotion] = useState<string>("");
  
  const [formExtraEquipmentFeeRepeat, setFormExtraEquipmentFeeRepeat] = useState<string>("");
  const [formExtraExtracurricularFeeRepeat, setFormExtraExtracurricularFeeRepeat] = useState<string>("");

  const [formExtraEquipmentFee, setFormExtraEquipmentFee] = useState<string>("");
  const [formExtraExtracurricularFee, setFormExtraExtracurricularFee] = useState<string>("");

  // SdExtracurricular Modal State
  const [isSdModalOpen, setIsSdModalOpen] = useState(false);
  const [sdModalMode, setSdModalMode] = useState<"create" | "edit">("create");
  const [selectedSdExtra, setSelectedSdExtra] = useState<SdExtracurricular | null>(null);

  // SdExtracurricular Form Fields
  const [formSdName, setFormSdName] = useState<string>("Pramuka");
  const [formSdFee, setFormSdFee] = useState<string>("");

  // FulldayTariff Modal State
  const [isFulldayModalOpen, setIsFulldayModalOpen] = useState(false);
  const [fulldayModalMode, setFulldayModalMode] = useState<"create" | "edit">("create");
  const [selectedFulldayTariff, setSelectedFulldayTariff] = useState<FulldayTariff | null>(null);

  // FulldayTariff Form Fields
  const [formFulldayUnitId, setFormFulldayUnitId] = useState<number>(1);
  const [formFulldayYear, setFormFulldayYear] = useState<number>(new Date().getFullYear());
  const [formFulldayFee, setFormFulldayFee] = useState<string>("");

  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const canManage = isSuperAdmin;

  const fetchTariffs = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get("/spp-tariffs");
      setTariffs(response.data.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal mengambil daftar tarif SPP");
    } finally {
      setLoading(false);
    }
  };

  const fetchExtraTariffs = async () => {
    setExtraLoading(true);
    setError(null);
    try {
      const response = await api.get("/extra-equipment-tariffs");
      setExtraTariffs(response.data.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal mengambil daftar tarif ekstra & peralatan");
    } finally {
      setExtraLoading(false);
    }
  };

  const fetchSdExtras = async () => {
    setSdLoading(true);
    setError(null);
    try {
      const response = await api.get("/sd-extracurriculars");
      setSdExtras(response.data.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal mengambil daftar eskul SD");
    } finally {
      setSdLoading(false);
    }
  };

  const fetchFulldayTariffs = async () => {
    setFulldayLoading(true);
    setError(null);
    try {
      const response = await api.get("/fullday-tariffs");
      setFulldayTariffs(response.data.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal mengambil daftar tarif fullday");
    } finally {
      setFulldayLoading(false);
    }
  };

  useEffect(() => {
    fetchTariffs();
    fetchExtraTariffs();
    fetchSdExtras();
    fetchFulldayTariffs();
  }, []);

  // Main Tariff Modal Actions
  const openCreateModal = () => {
    if (!canManage) return;
    setModalMode("create");
    setSelectedTariff(null);
    setFormUnitId(1);
    setFormYear(new Date().getFullYear());
    setFormAmount("");
    setFormDevelopmentFee("");
    setFormReRegistrationFee("");
    setFormUniformFee("");
    setIsModalOpen(true);
  };

  const openEditModal = (tariff: SppTariff) => {
    if (!canManage) return;
    setModalMode("edit");
    setSelectedTariff(tariff);
    setFormUnitId(tariff.schoolUnitId);
    setFormYear(tariff.enrollmentYear);
    setFormAmount(String(tariff.amount));
    setFormDevelopmentFee(String(tariff.developmentFee || 0));
    setFormReRegistrationFee(String(tariff.reRegistrationFee || 0));
    setFormUniformFee(String(tariff.uniformFee || 0));
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || isSubmitting) return;
    setError(null);
    setSuccessMsg(null);

    const amountNum = Number(formAmount);
    if (!formAmount || isNaN(amountNum) || amountNum <= 0) {
      setError("Nominal tarif SPP harus berupa angka positif");
      return;
    }

    const devFeeNum = Number(formDevelopmentFee || 0);
    const reRegFeeNum = Number(formReRegistrationFee || 0);
    const uniformFeeNum = Number(formUniformFee || 0);

    setIsSubmitting(true);
    try {
      const payload = {
        schoolUnitId: formUnitId,
        enrollmentYear: formYear,
        amount: amountNum,
        developmentFee: devFeeNum,
        reRegistrationFee: reRegFeeNum,
        uniformFee: uniformFeeNum,
      };

      if (modalMode === "create") {
        const response = await api.post("/spp-tariffs", payload);
        setSuccessMsg(response.data.message || "Tarif SPP berhasil ditambahkan");
      } else if (modalMode === "edit" && selectedTariff) {
        const response = await api.put(`/spp-tariffs/${selectedTariff.id}`, payload);
        setSuccessMsg(response.data.message || "Tarif SPP berhasil diperbarui");
      }
      setIsModalOpen(false);
      fetchTariffs();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menyimpan tarif SPP");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!canManage || deletingKey !== null) return;
    if (!confirm("Apakah Anda yakin ingin menghapus tarif SPP ini? Siswa yang terdaftar pada angkatan ini mungkin akan terdampak.")) {
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setDeletingKey(`spp-${id}`);
    try {
      const response = await api.delete(`/spp-tariffs/${id}`);
      setSuccessMsg(response.data.message || "Tarif SPP berhasil dihapus");
      fetchTariffs();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menghapus tarif SPP");
    } finally {
      setDeletingKey(null);
    }
  };

  // Extra Tariff Modal Actions
  const openExtraCreateModal = () => {
    if (!canManage) return;
    setExtraModalMode("create");
    setSelectedExtraTariff(null);
    setFormExtraUnitId(1);
    setFormExtraYear(new Date().getFullYear());
    setFormExtraLevel("KB");
    
    setFormExtraEquipmentFeeNew("");
    setFormExtraExtracurricularFeeNew("");
    setFormExtraEquipmentFeePromotion("");
    setFormExtraExtracurricularFeePromotion("");
    setFormExtraEquipmentFeeRepeat("");
    setFormExtraExtracurricularFeeRepeat("");
    setFormExtraEquipmentFee("");
    setFormExtraExtracurricularFee("");
    
    setIsExtraModalOpen(true);
  };

  const openExtraEditModal = (tariff: ExtraEquipmentTariff) => {
    if (!canManage) return;
    setExtraModalMode("edit");
    setSelectedExtraTariff(tariff);
    setFormExtraUnitId(tariff.schoolUnitId);
    setFormExtraYear(tariff.enrollmentYear);
    setFormExtraLevel(tariff.level);
    
    setFormExtraEquipmentFeeNew(String(tariff.equipmentFeeNew));
    setFormExtraExtracurricularFeeNew(String(tariff.extracurricularFeeNew));
    setFormExtraEquipmentFeePromotion(String(tariff.equipmentFeePromotion));
    setFormExtraExtracurricularFeePromotion(String(tariff.extracurricularFeePromotion));
    setFormExtraEquipmentFeeRepeat(String(tariff.equipmentFeeRepeat));
    setFormExtraExtracurricularFeeRepeat(String(tariff.extracurricularFeeRepeat));
    setFormExtraEquipmentFee(String(tariff.equipmentFee));
    setFormExtraExtracurricularFee(String(tariff.extracurricularFee));
    
    setIsExtraModalOpen(true);
  };

  const handleExtraSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || isSubmitting) return;
    setError(null);
    setSuccessMsg(null);

    const equipNewNum = Number(formExtraEquipmentFeeNew || 0);
    const extraNewNum = Number(formExtraExtracurricularFeeNew || 0);
    const equipPromNum = Number(formExtraEquipmentFeePromotion || 0);
    const extraPromNum = Number(formExtraExtracurricularFeePromotion || 0);
    const equipRepeatNum = Number(formExtraEquipmentFeeRepeat || 0);
    const extraRepeatNum = Number(formExtraExtracurricularFeeRepeat || 0);
    
    const equipFeeNum = Number(formExtraEquipmentFee || 0);
    const extraFeeNum = Number(formExtraExtracurricularFee || 0);

    if (
      isNaN(equipNewNum) || equipNewNum < 0 || isNaN(extraNewNum) || extraNewNum < 0 ||
      isNaN(equipPromNum) || equipPromNum < 0 || isNaN(extraPromNum) || extraPromNum < 0 ||
      isNaN(equipRepeatNum) || equipRepeatNum < 0 || isNaN(extraRepeatNum) || extraRepeatNum < 0 ||
      isNaN(equipFeeNum) || equipFeeNum < 0 || isNaN(extraFeeNum) || extraFeeNum < 0
    ) {
      setError("Nominal biaya harus berupa angka non-negatif");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        schoolUnitId: formExtraUnitId,
        enrollmentYear: formExtraYear,
        level: formExtraLevel,
        equipmentFeeNew: equipNewNum,
        extracurricularFeeNew: extraNewNum,
        equipmentFeePromotion: equipPromNum,
        extracurricularFeePromotion: extraPromNum,
        equipmentFeeRepeat: equipRepeatNum,
        extracurricularFeeRepeat: extraRepeatNum,
        equipmentFee: equipFeeNum || equipNewNum,
        extracurricularFee: extraFeeNum || extraNewNum,
      };

      if (extraModalMode === "create") {
        const response = await api.post("/extra-equipment-tariffs", payload);
        setSuccessMsg(response.data.message || "Tarif ekstra & peralatan berhasil ditambahkan");
      } else if (extraModalMode === "edit" && selectedExtraTariff) {
        const response = await api.put(`/extra-equipment-tariffs/${selectedExtraTariff.id}`, payload);
        setSuccessMsg(response.data.message || "Tarif ekstra & peralatan berhasil diperbarui");
      }
      setIsExtraModalOpen(false);
      fetchExtraTariffs();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menyimpan tarif ekstra & peralatan");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExtraDelete = async (id: number) => {
    if (!canManage || deletingKey !== null) return;
    if (!confirm("Apakah Anda yakin ingin menghapus tarif ekstra & peralatan ini?")) {
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setDeletingKey(`extra-${id}`);
    try {
      const response = await api.delete(`/extra-equipment-tariffs/${id}`);
      setSuccessMsg(response.data.message || "Tarif ekstra & peralatan berhasil dihapus");
      fetchExtraTariffs();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menghapus tarif");
    } finally {
      setDeletingKey(null);
    }
  };

  // SdExtracurricular Modal Actions
  const openSdCreateModal = () => {
    if (!canManage) return;
    setSdModalMode("create");
    setSelectedSdExtra(null);
    setFormSdName("");
    setFormSdFee("");
    setIsSdModalOpen(true);
  };

  const openSdEditModal = (item: SdExtracurricular) => {
    if (!canManage) return;
    setSdModalMode("edit");
    setSelectedSdExtra(item);
    setFormSdName(item.name);
    setFormSdFee(String(item.fee));
    setIsSdModalOpen(true);
  };

  const handleSdSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || isSubmitting) return;
    setError(null);
    setSuccessMsg(null);

    const feeNum = Number(formSdFee || 0);
    if (!formSdName.trim()) {
      setError("Nama ekstrakurikuler SD tidak boleh kosong");
      return;
    }
    if (isNaN(feeNum) || feeNum < 0) {
      setError("Nominal biaya harus berupa angka non-negatif");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: formSdName.trim(),
        fee: feeNum,
      };

      if (sdModalMode === "create") {
        const response = await api.post("/sd-extracurriculars", payload);
        setSuccessMsg(response.data.message || "Ekskul SD berhasil ditambahkan");
      } else if (sdModalMode === "edit" && selectedSdExtra) {
        const response = await api.put(`/sd-extracurriculars/${selectedSdExtra.id}`, payload);
        setSuccessMsg(response.data.message || "Ekskul SD berhasil diperbarui");
      }
      setIsSdModalOpen(false);
      fetchSdExtras();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menyimpan ekskul SD");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSdDelete = async (id: number) => {
    if (!canManage || deletingKey !== null) return;
    if (!confirm("Apakah Anda yakin ingin menghapus ekskul SD ini?")) {
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setDeletingKey(`sd-${id}`);
    try {
      const response = await api.delete(`/sd-extracurriculars/${id}`);
      setSuccessMsg(response.data.message || "Ekskul SD berhasil dihapus");
      fetchSdExtras();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menghapus ekskul SD");
    } finally {
      setDeletingKey(null);
    }
  };

  // FulldayTariff Modal Actions
  const openFulldayCreateModal = () => {
    if (!canManage) return;
    setFulldayModalMode("create");
    setSelectedFulldayTariff(null);
    setFormFulldayUnitId(1);
    setFormFulldayYear(new Date().getFullYear());
    setFormFulldayFee("");
    setIsFulldayModalOpen(true);
  };

  const openFulldayEditModal = (item: FulldayTariff) => {
    if (!canManage) return;
    setFulldayModalMode("edit");
    setSelectedFulldayTariff(item);
    setFormFulldayUnitId(item.schoolUnitId);
    setFormFulldayYear(item.enrollmentYear);
    setFormFulldayFee(String(item.monthlyFee));
    setIsFulldayModalOpen(true);
  };

  const handleFulldaySave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || isSubmitting) return;
    setError(null);
    setSuccessMsg(null);

    const feeNum = Number(formFulldayFee || 0);
    if (isNaN(feeNum) || feeNum < 0) {
      setError("Nominal tarif Fullday harus berupa angka non-negatif");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        schoolUnitId: formFulldayUnitId,
        enrollmentYear: formFulldayYear,
        monthlyFee: feeNum,
      };

      if (fulldayModalMode === "create") {
        const response = await api.post("/fullday-tariffs", payload);
        setSuccessMsg(response.data.message || "Tarif Fullday berhasil ditambahkan");
      } else if (fulldayModalMode === "edit" && selectedFulldayTariff) {
        const response = await api.put(`/fullday-tariffs/${selectedFulldayTariff.id}`, payload);
        setSuccessMsg(response.data.message || "Tarif Fullday berhasil diperbarui");
      }
      setIsFulldayModalOpen(false);
      fetchFulldayTariffs();
    } catch (err: any) {
      const serverMsg = err.response?.data?.message;
      const validationErrors = err.response?.data?.errors;
      if (validationErrors && Array.isArray(validationErrors)) {
        const detailMsg = validationErrors.map((e: any) => `${e.field}: ${e.message}`).join(", ");
        setError(`${serverMsg} (${detailMsg})`);
      } else {
        setError(serverMsg || "Gagal menyimpan tarif Fullday");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFulldayDelete = async (id: number) => {
    if (!canManage || deletingKey !== null) return;
    if (!confirm("Apakah Anda yakin ingin menghapus tarif Fullday ini?")) {
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setDeletingKey(`fullday-${id}`);
    try {
      const response = await api.delete(`/fullday-tariffs/${id}`);
      setSuccessMsg(response.data.message || "Tarif Fullday berhasil dihapus");
      fetchFulldayTariffs();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menghapus tarif Fullday");
    } finally {
      setDeletingKey(null);
    }
  };

  const getUnitName = (unitId: number) => {
    return SCHOOL_UNITS.find((u) => u.id === unitId)?.name || `Unit ${unitId}`;
  };

  const formatRupiah = (value: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(value);
  };

  const handleExtraUnitChange = (unitId: number) => {
    setFormExtraUnitId(unitId);
    if (unitId === 1) {
      setFormExtraLevel("KB");
    } else if (unitId === 2) {
      setFormExtraLevel("A");
    }
  };

  return (
    <div className="space-y-6 relative text-xs">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-indigo-400" />
            Master Tarif SPP & Biaya Tambahan
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Konfigurasi tarif dasar bulanan SPP, uang gedung, biaya peralatan, eskul, serta uang daftar ulang.
          </p>
        </div>

        {isSuperAdmin && (
          <button
            onClick={() => {
              if (activeTab === "spp") openCreateModal();
              else if (activeTab === "extra") openExtraCreateModal();
              else if (activeTab === "sd-extra") openSdCreateModal();
              else if (activeTab === "fullday") openFulldayCreateModal();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-500/10 hover:shadow-indigo-500/20 transition-all self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {activeTab === "spp"
              ? "Tambah Tarif SPP"
              : activeTab === "extra"
              ? "Tambah Tarif Ekstra/Peralatan"
              : activeTab === "sd-extra"
              ? "Tambah Ekskul SD"
              : "Tambah Tarif Fullday"}
          </button>
        )}
      </div>

      {/* Tabs System (WAI-ARIA tablist with keyboard navigation) */}
      <div
        role="tablist"
        aria-label="Kategori tarif sekolah"
        onKeyDown={(e: React.KeyboardEvent<HTMLDivElement>) => {
          const order: Array<"spp" | "extra" | "sd-extra" | "fullday"> = [
            "spp",
            "extra",
            "sd-extra",
            "fullday",
          ];
          const currentIdx = order.indexOf(activeTab);
          let nextIdx = currentIdx;
          if (e.key === "ArrowRight") nextIdx = (currentIdx + 1) % order.length;
          else if (e.key === "ArrowLeft") nextIdx = (currentIdx - 1 + order.length) % order.length;
          else if (e.key === "Home") nextIdx = 0;
          else if (e.key === "End") nextIdx = order.length - 1;
          else return;

          e.preventDefault();
          const nextTab = order[nextIdx];
          setActiveTab(nextTab);
          setError(null);
          setSuccessMsg(null);
          document.getElementById(`tariffs-tab-${nextTab}`)?.focus();
        }}
        className="flex border-b border-slate-800/80 gap-2 overflow-x-auto whitespace-nowrap"
      >
        <button
          id="tariffs-tab-spp"
          type="button"
          role="tab"
          aria-selected={activeTab === "spp"}
          tabIndex={activeTab === "spp" ? 0 : -1}
          onClick={() => {
            setActiveTab("spp");
            setError(null);
            setSuccessMsg(null);
          }}
          className={`px-3 py-2.5 text-xs font-bold transition-all relative flex items-center gap-2 rounded-t-lg cursor-pointer shrink-0 ${
            activeTab === "spp"
              ? "text-indigo-700 bg-indigo-100/70 dark:bg-indigo-500/15 dark:text-indigo-300"
              : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/25 dark:hover:text-slate-200"
          }`}
        >
          <Settings className="w-3.5 h-3.5" aria-hidden="true" />
          Tarif Utama (SPP & Uang Gedung)
          {activeTab === "spp" && (
            <span className="absolute bottom-0 left-0 right-0 border-b-2 border-indigo-600 dark:border-indigo-400" aria-hidden="true"></span>
          )}
        </button>
        <button
          id="tariffs-tab-extra"
          type="button"
          role="tab"
          aria-selected={activeTab === "extra"}
          tabIndex={activeTab === "extra" ? 0 : -1}
          onClick={() => {
            setActiveTab("extra");
            setError(null);
            setSuccessMsg(null);
          }}
          className={`px-3 py-2.5 text-xs font-bold transition-all relative flex items-center gap-2 rounded-t-lg cursor-pointer shrink-0 ${
            activeTab === "extra"
              ? "text-indigo-700 bg-indigo-100/70 dark:bg-indigo-500/15 dark:text-indigo-300"
              : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/25 dark:hover:text-slate-200"
          }`}
        >
          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
          Tarif Ekstra & Peralatan (KB & RA)
          {activeTab === "extra" && (
            <span className="absolute bottom-0 left-0 right-0 border-b-2 border-indigo-600 dark:border-indigo-400" aria-hidden="true"></span>
          )}
        </button>
        <button
          id="tariffs-tab-sd-extra"
          type="button"
          role="tab"
          aria-selected={activeTab === "sd-extra"}
          tabIndex={activeTab === "sd-extra" ? 0 : -1}
          onClick={() => {
            setActiveTab("sd-extra");
            setError(null);
            setSuccessMsg(null);
          }}
          className={`px-3 py-2.5 text-xs font-bold transition-all relative flex items-center gap-2 rounded-t-lg cursor-pointer shrink-0 ${
            activeTab === "sd-extra"
              ? "text-indigo-700 bg-indigo-100/70 dark:bg-indigo-500/15 dark:text-indigo-300"
              : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/25 dark:hover:text-slate-200"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          Eskul SD (Opsional)
          {activeTab === "sd-extra" && (
            <span className="absolute bottom-0 left-0 right-0 border-b-2 border-indigo-600 dark:border-indigo-400" aria-hidden="true"></span>
          )}
        </button>
        <button
          id="tariffs-tab-fullday"
          type="button"
          role="tab"
          aria-selected={activeTab === "fullday"}
          tabIndex={activeTab === "fullday" ? 0 : -1}
          onClick={() => {
            setActiveTab("fullday");
            setError(null);
            setSuccessMsg(null);
          }}
          className={`px-3 py-2.5 text-xs font-bold transition-all relative flex items-center gap-2 rounded-t-lg cursor-pointer shrink-0 ${
            activeTab === "fullday"
              ? "text-indigo-700 bg-indigo-100/70 dark:bg-indigo-500/15 dark:text-indigo-300"
              : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/25 dark:hover:text-slate-200"
          }`}
        >
          <DollarSign className="w-3.5 h-3.5" aria-hidden="true" />
          Fullday (KB & RA)
          {activeTab === "fullday" && (
            <span className="absolute bottom-0 left-0 right-0 border-b-2 border-indigo-600 dark:border-indigo-400" aria-hidden="true"></span>
          )}
        </button>
      </div>

      {/* Feedback Alerts */}
      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2 bg-emerald-950/40 border border-emerald-500/30 p-3 rounded-lg text-xs text-emerald-400"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 bg-red-950/40 border border-red-500/30 p-3 rounded-lg text-xs text-red-400"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* TAB 1: Main SPP Tariffs */}
      {activeTab === "spp" && (
        <div
          role="tabpanel"
          aria-labelledby="tariffs-tab-spp"
          className="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur-md"
        >
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="spp-tariffs-table-caption"
            className="overflow-x-auto"
          >
            {loading ? (
              <div role="status" className="p-12 text-center text-xs text-slate-500 animate-pulse">
                Memuat data tarif dasar SPP...
              </div>
            ) : tariffs.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500">
                Tidak ada data konfigurasi tarif dasar SPP.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <caption id="spp-tariffs-table-caption" className="visually-hidden">
                  Daftar konfigurasi tarif dasar SPP dan uang gedung
                </caption>
                <thead>
                  <tr className="border-b border-slate-800/80 bg-slate-950/30 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    <th scope="col" className="px-6 py-4">Unit Sekolah</th>
                    <th scope="col" className="px-6 py-4">Tahun Angkatan</th>
                    <th scope="col" className="px-6 py-4">Tarif Bulanan SPP</th>
                    <th scope="col" className="px-6 py-4">Uang Pengembangan</th>
                    <th scope="col" className="px-6 py-4">Uang Daftar Ulang</th>
                    <th scope="col" className="px-6 py-4">Biaya Seragam</th>
                    {isSuperAdmin && <th scope="col" className="px-6 py-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50 text-xs text-slate-300">
                  {tariffs.map((tariff) => (
                    <tr
                      key={tariff.id}
                      className="hover:bg-slate-800/10 transition-colors"
                    >
                      <td className="px-6 py-4 font-semibold text-white">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium border bg-indigo-500/10 text-indigo-400 border-indigo-500/20">
                          {getUnitName(tariff.schoolUnitId)}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-300">
                        Angkatan {tariff.enrollmentYear}
                      </td>
                      <td className="px-6 py-4 font-bold text-white">
                        {formatRupiah(tariff.amount)}
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-300">
                        {formatRupiah(tariff.developmentFee || 0)}
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-300">
                        {formatRupiah(tariff.reRegistrationFee || 0)}
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-300">
                        {formatRupiah(tariff.uniformFee || 0)}
                      </td>
                      {isSuperAdmin && (
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(tariff)}
                              className="p-1.5 rounded-lg border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                              title="Edit Tarif"
                              aria-label={`Edit tarif SPP ${getUnitName(tariff.schoolUnitId)} angkatan ${tariff.enrollmentYear}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(tariff.id)}
                              className="p-1.5 rounded-lg border border-slate-800 hover:border-red-500/20 text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                              title="Hapus Tarif"
                              aria-label={`Hapus tarif SPP ${getUnitName(tariff.schoolUnitId)} angkatan ${tariff.enrollmentYear}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Extra & Equipment Tariffs */}
      {activeTab === "extra" && (
        <div
          role="tabpanel"
          aria-labelledby="tariffs-tab-extra"
          className="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur-md"
        >
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="extra-tariffs-table-caption"
            className="overflow-x-auto"
          >
            {extraLoading ? (
              <div role="status" className="p-12 text-center text-xs text-slate-500 animate-pulse">
                Memuat data tarif tambahan...
              </div>
            ) : extraTariffs.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500">
                Tidak ada data konfigurasi tarif ekstra dan peralatan.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-slate-300">
                <caption id="extra-tariffs-table-caption" className="visually-hidden">
                  Daftar konfigurasi tarif ekstra dan peralatan KB serta RA
                </caption>
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th scope="col" className="px-4 py-4" rowSpan={2}>Unit Sekolah</th>
                    <th scope="col" className="px-4 py-4" rowSpan={2}>Tahun Angkatan</th>
                    <th scope="col" className="px-4 py-4" rowSpan={2}>Tingkatan</th>
                    <th scope="colgroup" className="px-4 py-2 text-center border-b border-slate-800/80" colSpan={3}>Uang Peralatan (IDR)</th>
                    <th scope="colgroup" className="px-4 py-2 text-center border-b border-slate-800/80" colSpan={3}>Ekstrakurikuler (IDR)</th>
                    {isSuperAdmin && <th scope="col" className="px-4 py-4 text-right" rowSpan={2}>Aksi</th>}
                  </tr>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-[9px] font-bold text-slate-400 uppercase tracking-wider text-center">
                    <th scope="col" className="px-2 py-2 border-r border-slate-800/40">Baru</th>
                    <th scope="col" className="px-2 py-2 border-r border-slate-800/40">Naik</th>
                    <th scope="col" className="px-2 py-2">Tinggal</th>
                    <th scope="col" className="px-2 py-2 border-l border-r border-slate-800/40">Baru</th>
                    <th scope="col" className="px-2 py-2 border-r border-slate-800/40">Naik</th>
                    <th scope="col" className="px-2 py-2">Tinggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50 text-xs text-slate-300">
                  {extraTariffs.map((t) => (
                    <tr
                      key={t.id}
                      className="hover:bg-slate-800/10 transition-colors"
                    >
                      <td className="px-4 py-4 font-semibold text-white">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium border bg-violet-500/10 text-violet-400 border-violet-500/20">
                          {getUnitName(t.schoolUnitId)}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-medium text-slate-300">
                        Angkatan {t.enrollmentYear}
                      </td>
                      <td className="px-4 py-4 font-bold text-white">
                        {t.schoolUnitId === 2 ? `Kelompok ${t.level}` : t.level}
                      </td>
                      
                      {/* Peralatan */}
                      <td className="px-2 py-4 text-center font-bold text-emerald-400 border-r border-slate-800/20">
                        {formatRupiah(t.equipmentFeeNew)}
                      </td>
                      <td className="px-2 py-4 text-center font-bold text-sky-400 border-r border-slate-800/20">
                        {formatRupiah(t.equipmentFeePromotion)}
                      </td>
                      <td className="px-2 py-4 text-center font-bold text-rose-400">
                        {formatRupiah(t.equipmentFeeRepeat)}
                      </td>

                      {/* Ekskul */}
                      <td className="px-2 py-4 text-center font-bold text-emerald-400 border-l border-r border-slate-800/20">
                        {formatRupiah(t.extracurricularFeeNew)}
                      </td>
                      <td className="px-2 py-4 text-center font-bold text-sky-400 border-r border-slate-800/20">
                        {formatRupiah(t.extracurricularFeePromotion)}
                      </td>
                      <td className="px-2 py-4 text-center font-bold text-rose-400">
                        {formatRupiah(t.extracurricularFeeRepeat)}
                      </td>

                      {isSuperAdmin && (
                        <td className="px-4 py-4 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => openExtraEditModal(t)}
                              className="p-1.5 rounded-lg border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                              title="Edit Tarif"
                              aria-label={`Edit tarif ekstra ${getUnitName(t.schoolUnitId)} angkatan ${t.enrollmentYear} tingkat ${t.level}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExtraDelete(t.id)}
                              className="p-1.5 rounded-lg border border-slate-800 hover:border-red-500/20 text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                              title="Hapus Tarif"
                              aria-label={`Hapus tarif ekstra ${getUnitName(t.schoolUnitId)} angkatan ${t.enrollmentYear} tingkat ${t.level}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SD Extracurriculars */}
      {activeTab === "sd-extra" && (
        <div
          role="tabpanel"
          aria-labelledby="tariffs-tab-sd-extra"
          className="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur-md"
        >
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="sd-extra-table-caption"
            className="overflow-x-auto"
          >
            {sdLoading ? (
              <div role="status" className="p-12 text-center text-xs text-slate-500 animate-pulse">
                Memuat data ekskul SD...
              </div>
            ) : sdExtras.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500">
                Belum ada data kegiatan ekstrakurikuler SD. Klik "Tambah Ekskul SD" untuk memulai.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <caption id="sd-extra-table-caption" className="visually-hidden">
                  Daftar biaya ekstrakurikuler SD opsional
                </caption>
                <thead>
                  <tr className="border-b border-slate-800/80 bg-slate-950/30 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    <th scope="col" className="px-6 py-4">Nama Kegiatan Ekstrakurikuler</th>
                    <th scope="col" className="px-6 py-4">Biaya Kegiatan (IDR)</th>
                    {isSuperAdmin && <th scope="col" className="px-6 py-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50 text-xs text-slate-300">
                  {sdExtras.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-800/10 transition-colors"
                    >
                      <td className="px-6 py-4 font-bold text-white flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse"></span>
                        {item.name}
                      </td>
                      <td className="px-6 py-4 font-semibold text-indigo-400">
                        {formatRupiah(item.fee)}
                      </td>
                      {isSuperAdmin && (
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => openSdEditModal(item)}
                              className="p-1.5 rounded-lg border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                              title="Edit Ekskul"
                              aria-label={`Edit ekskul SD ${item.name}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSdDelete(item.id)}
                              className="p-1.5 rounded-lg border border-slate-800 hover:border-red-500/20 text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                              title="Hapus Ekskul"
                              aria-label={`Hapus ekskul SD ${item.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Fullday Tariffs (KB & RA) */}
      {activeTab === "fullday" && (
        <div
          role="tabpanel"
          aria-labelledby="tariffs-tab-fullday"
          className="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur-md"
        >
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="fullday-tariffs-table-caption"
            className="overflow-x-auto"
          >
            {fulldayLoading ? (
              <div role="status" className="p-12 text-center text-xs text-slate-500 animate-pulse">
                Memuat data tarif Fullday...
              </div>
            ) : fulldayTariffs.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500">
                Belum ada data konfigurasi tarif Fullday (KB & RA). Klik "Tambah Tarif Fullday" untuk menambahkan.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <caption id="fullday-tariffs-table-caption" className="visually-hidden">
                  Daftar konfigurasi tarif Fullday KB dan RA
                </caption>
                <thead>
                  <tr className="border-b border-slate-800/80 bg-slate-950/30 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    <th scope="col" className="px-6 py-4">Unit Sekolah</th>
                    <th scope="col" className="px-6 py-4">Tahun Angkatan</th>
                    <th scope="col" className="px-6 py-4">Biaya Fullday Bulanan (IDR)</th>
                    {isSuperAdmin && <th scope="col" className="px-6 py-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50 text-xs text-slate-300">
                  {fulldayTariffs.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-800/10 transition-colors"
                    >
                      <td className="px-6 py-4 font-semibold text-white">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium border bg-amber-500/10 text-amber-400 border-amber-500/20">
                          {getUnitName(item.schoolUnitId)}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-300">
                        Angkatan {item.enrollmentYear}
                      </td>
                      <td className="px-6 py-4 font-bold text-emerald-400">
                        {formatRupiah(item.monthlyFee)}
                      </td>
                      {isSuperAdmin && (
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => openFulldayEditModal(item)}
                              className="p-1.5 rounded-lg border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                              title="Edit Tarif"
                              aria-label={`Edit tarif Fullday ${getUnitName(item.schoolUnitId)} angkatan ${item.enrollmentYear}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFulldayDelete(item.id)}
                              className="p-1.5 rounded-lg border border-slate-800 hover:border-red-500/20 text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                              title="Hapus Tarif"
                              aria-label={`Hapus tarif Fullday ${getUnitName(item.schoolUnitId)} angkatan ${item.enrollmentYear}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Main SPP Tariff CRUD Dialog */}
      <ModalDialog
        isOpen={isModalOpen && canManage}
        onClose={() => setIsModalOpen(false)}
        dismissible={!isSubmitting}
        ariaLabelledBy="spp-tariff-modal-title"
        dialogClassName="w-full max-w-md"
        panelClassName="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative text-slate-100 animate-scale-up"
      >
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => setIsModalOpen(false)}
          aria-label="Tutup dialog tarif SPP"
          className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <h2 id="spp-tariff-modal-title" className="text-base font-bold text-white mb-6 pr-6">
          {modalMode === "create" ? "Konfigurasi Tarif SPP Baru" : "Edit Nominal Tarif SPP"}
        </h2>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {/* Unit field */}
          <div className="space-y-1.5">
            <label htmlFor="spp-form-unit" className="font-semibold text-slate-300 block">
              Unit Sekolah
            </label>
            {modalMode === "create" ? (
              <select
                id="spp-form-unit"
                name="schoolUnitId"
                value={formUnitId}
                onChange={(e) => setFormUnitId(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
              >
                {SCHOOL_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="bg-slate-950/50 border border-slate-850 p-2.5 rounded-lg text-slate-400">
                {getUnitName(formUnitId)}
              </div>
            )}
          </div>

          {/* Enrollment Year field */}
          <div className="space-y-1.5">
            <label htmlFor="spp-form-year" className="font-semibold text-slate-300 block">
              Tahun Angkatan
            </label>
            {modalMode === "create" ? (
              <input
                id="spp-form-year"
                name="enrollmentYear"
                type="number"
                inputMode="numeric"
                min="2000"
                max="9999"
                value={formYear}
                onChange={(e) => setFormYear(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
              />
            ) : (
              <div className="bg-slate-950/50 border border-slate-850 p-2.5 rounded-lg text-slate-400">
                Angkatan {formYear}
              </div>
            )}
          </div>

          {/* Amount field */}
          <div className="space-y-1.5">
            <label htmlFor="spp-form-amount" className="font-semibold text-slate-300 block">
              Tarif Bulanan SPP (IDR)
            </label>
            <input
              id="spp-form-amount"
              name="amount"
              type="number"
              inputMode="numeric"
              min="1"
              required
              placeholder="Contoh: 150000"
              value={formAmount}
              onChange={(e) => setFormAmount(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          {/* Development Fee */}
          <div className="space-y-1.5">
            <label htmlFor="spp-form-dev" className="font-semibold text-slate-300 block">
              Uang Pengembangan (IDR)
            </label>
            <input
              id="spp-form-dev"
              name="developmentFee"
              type="number"
              inputMode="numeric"
              min="0"
              placeholder="Contoh: 1000000"
              value={formDevelopmentFee}
              onChange={(e) => setFormDevelopmentFee(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          {/* Re-registration Fee */}
          <div className="space-y-1.5">
            <label htmlFor="spp-form-rereg" className="font-semibold text-slate-300 block">
              Uang Daftar Ulang (IDR)
            </label>
            <input
              id="spp-form-rereg"
              name="reRegistrationFee"
              type="number"
              inputMode="numeric"
              min="0"
              placeholder="Contoh: 250000"
              value={formReRegistrationFee}
              onChange={(e) => setFormReRegistrationFee(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          {/* Uniform Fee */}
          <div className="space-y-1.5">
            <label htmlFor="spp-form-uniform" className="font-semibold text-slate-300 block">
              Biaya Seragam (IDR)
            </label>
            <input
              id="spp-form-uniform"
              name="uniformFee"
              type="number"
              inputMode="numeric"
              min="0"
              placeholder="Contoh: 600000"
              value={formUniformFee}
              onChange={(e) => setFormUniformFee(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          {/* Submit Buttons */}
          <div className="flex gap-3 justify-end pt-4 border-t border-slate-800/60 mt-6">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-lg font-medium transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium shadow-md shadow-indigo-500/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? "Menyimpan..." : modalMode === "create" ? "Tambah Tarif" : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Extra Tariff CRUD Dialog */}
      <ModalDialog
        isOpen={isExtraModalOpen && canManage}
        onClose={() => setIsExtraModalOpen(false)}
        dismissible={!isSubmitting}
        ariaLabelledBy="extra-tariff-modal-title"
        dialogClassName="w-full max-w-lg"
        panelClassName="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative overflow-y-auto max-h-[90dvh] text-slate-100 animate-scale-up"
      >
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => setIsExtraModalOpen(false)}
          aria-label="Tutup dialog tarif ekstra dan peralatan"
          className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <h2 id="extra-tariff-modal-title" className="text-base font-bold text-white mb-6 pr-6">
          {extraModalMode === "create" ? "Konfigurasi Tarif Ekstra & Peralatan Baru" : "Edit Nominal Tarif"}
        </h2>

        <form onSubmit={handleExtraSave} className="space-y-4 text-xs">
          {/* Unit & Year Row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="extra-form-unit" className="font-semibold text-slate-300 block">
                Unit Sekolah (KB / RA)
              </label>
              {extraModalMode === "create" ? (
                <select
                  id="extra-form-unit"
                  value={formExtraUnitId}
                  onChange={(e) => handleExtraUnitChange(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                >
                  <option value={1}>KB</option>
                  <option value={2}>RA</option>
                </select>
              ) : (
                <div className="bg-slate-950/50 border border-slate-850 p-2.5 rounded-lg text-slate-400">
                  {getUnitName(formExtraUnitId)}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="extra-form-year" className="font-semibold text-slate-300 block">
                Tahun Angkatan
              </label>
              {extraModalMode === "create" ? (
                <input
                  id="extra-form-year"
                  type="number"
                  inputMode="numeric"
                  min="2000"
                  max="9999"
                  value={formExtraYear}
                  onChange={(e) => setFormExtraYear(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                />
              ) : (
                <div className="bg-slate-950/50 border border-slate-850 p-2.5 rounded-lg text-slate-400">
                  Angkatan {formExtraYear}
                </div>
              )}
            </div>
          </div>

          {/* Level / Tingkat field */}
          <div className="space-y-1.5">
            <label htmlFor="extra-form-level" className="font-semibold text-slate-300 block">
              Tingkatan
            </label>
            {extraModalMode === "create" ? (
              formExtraUnitId === 1 ? (
                <div className="bg-slate-950/50 border border-slate-850 p-2.5 rounded-lg text-slate-400">
                  KB
                </div>
              ) : (
                <select
                  id="extra-form-level"
                  value={formExtraLevel}
                  onChange={(e) => setFormExtraLevel(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                >
                  <option value="A">Kelompok A</option>
                  <option value="B">Kelompok B</option>
                </select>
              )
            ) : (
              <div className="bg-slate-950/50 border border-slate-850 p-2.5 rounded-lg text-slate-400">
                {formExtraUnitId === 2 ? `Kelompok ${formExtraLevel}` : formExtraLevel}
              </div>
            )}
          </div>

          {/* Murid Baru (BARU) Section */}
          <fieldset className="bg-slate-950/60 p-4 border border-slate-850 rounded-xl space-y-3">
            <legend className="font-bold text-emerald-400 flex items-center gap-1.5 px-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true"></span>
              Kategori: Murid Baru (BARU)
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="extra-equip-new" className="text-slate-400 block">
                  Uang Peralatan (IDR)
                </label>
                <input
                  id="extra-equip-new"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="Contoh: 300000"
                  value={formExtraEquipmentFeeNew}
                  onChange={(e) => setFormExtraEquipmentFeeNew(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="extra-ekskul-new" className="text-slate-400 block">
                  Uang Ekskul (IDR)
                </label>
                <input
                  id="extra-ekskul-new"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="Contoh: 150000"
                  value={formExtraExtracurricularFeeNew}
                  onChange={(e) => setFormExtraExtracurricularFeeNew(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>
          </fieldset>

          {/* Naik Kelas (NAIK_KELAS) Section */}
          <fieldset className="bg-slate-950/60 p-4 border border-slate-850 rounded-xl space-y-3">
            <legend className="font-bold text-sky-400 flex items-center gap-1.5 px-1">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" aria-hidden="true"></span>
              Kategori: Naik Kelas (NAIK_KELAS)
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="extra-equip-promo" className="text-slate-400 block">
                  Uang Peralatan (IDR)
                </label>
                <input
                  id="extra-equip-promo"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="Contoh: 150000"
                  value={formExtraEquipmentFeePromotion}
                  onChange={(e) => setFormExtraEquipmentFeePromotion(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="extra-ekskul-promo" className="text-slate-400 block">
                  Uang Ekskul (IDR)
                </label>
                <input
                  id="extra-ekskul-promo"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="Contoh: 150000"
                  value={formExtraExtracurricularFeePromotion}
                  onChange={(e) => setFormExtraExtracurricularFeePromotion(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>
          </fieldset>

          {/* Tinggal Kelas (TINGGAL_KELAS) Section */}
          <fieldset className="bg-slate-950/60 p-4 border border-slate-850 rounded-xl space-y-3">
            <legend className="font-bold text-rose-400 flex items-center gap-1.5 px-1">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" aria-hidden="true"></span>
              Kategori: Tinggal Kelas (TINGGAL_KELAS)
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="extra-equip-repeat" className="text-slate-400 block">
                  Uang Peralatan (IDR)
                </label>
                <input
                  id="extra-equip-repeat"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="Contoh: 150000"
                  value={formExtraEquipmentFeeRepeat}
                  onChange={(e) => setFormExtraEquipmentFeeRepeat(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="extra-ekskul-repeat" className="text-slate-400 block">
                  Uang Ekskul (IDR)
                </label>
                <input
                  id="extra-ekskul-repeat"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="Contoh: 150000"
                  value={formExtraExtracurricularFeeRepeat}
                  onChange={(e) => setFormExtraExtracurricularFeeRepeat(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>
          </fieldset>

          {/* Submit Buttons */}
          <div className="flex gap-3 justify-end pt-4 border-t border-slate-800/60 mt-6">
            <button
              type="button"
              onClick={() => setIsExtraModalOpen(false)}
              className="px-4 py-2 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-lg font-medium transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium shadow-md shadow-indigo-500/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? "Menyimpan..." : extraModalMode === "create" ? "Tambah Tarif" : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* SD Extracurricular CRUD Dialog */}
      <ModalDialog
        isOpen={isSdModalOpen && canManage}
        onClose={() => setIsSdModalOpen(false)}
        dismissible={!isSubmitting}
        ariaLabelledBy="sd-extra-modal-title"
        dialogClassName="w-full max-w-md"
        panelClassName="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative text-slate-100 animate-scale-up"
      >
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => setIsSdModalOpen(false)}
          aria-label="Tutup dialog ekskul SD"
          className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <h2 id="sd-extra-modal-title" className="text-base font-bold text-white mb-6 pr-6">
          {sdModalMode === "create" ? "Tambah Kegiatan Ekskul SD Baru" : "Edit Ekskul SD"}
        </h2>

        <form onSubmit={handleSdSave} className="space-y-4 text-xs">
          {/* Name field */}
          <div className="space-y-1.5">
            <label htmlFor="sd-extra-name" className="font-semibold text-slate-300 block">
              Nama Kegiatan Ekskul
            </label>
            <input
              id="sd-extra-name"
              name="name"
              type="text"
              placeholder="Contoh: Panahan, Pramuka, Taekwondo"
              value={formSdName}
              onChange={(e) => setFormSdName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
              required
            />
          </div>

          {/* Fee field */}
          <div className="space-y-1.5">
            <label htmlFor="sd-extra-fee" className="font-semibold text-slate-300 block">
              Biaya Ekskul per Bulan (IDR)
            </label>
            <input
              id="sd-extra-fee"
              name="fee"
              type="number"
              inputMode="numeric"
              min="0"
              placeholder="Contoh: 100000"
              value={formSdFee}
              onChange={(e) => setFormSdFee(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
              required
            />
          </div>

          {/* Submit Buttons */}
          <div className="flex gap-3 justify-end pt-4 border-t border-slate-800/60 mt-6">
            <button
              type="button"
              onClick={() => setIsSdModalOpen(false)}
              className="px-4 py-2 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-lg font-medium transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium shadow-md shadow-indigo-500/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? "Menyimpan..." : sdModalMode === "create" ? "Tambah Ekskul" : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Fullday Tariff CRUD Dialog */}
      <ModalDialog
        isOpen={isFulldayModalOpen && canManage}
        onClose={() => setIsFulldayModalOpen(false)}
        dismissible={!isSubmitting}
        ariaLabelledBy="fullday-modal-title"
        dialogClassName="w-full max-w-md"
        panelClassName="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative text-slate-100 animate-scale-up"
      >
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => setIsFulldayModalOpen(false)}
          aria-label="Tutup dialog tarif Fullday"
          className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <h2 id="fullday-modal-title" className="text-base font-bold text-white mb-6 pr-6">
          {fulldayModalMode === "create" ? "Tambah Tarif Fullday (KB & RA)" : "Edit Tarif Fullday"}
        </h2>

        <form onSubmit={handleFulldaySave} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label htmlFor="fullday-form-unit" className="font-semibold text-slate-300 block">
              Unit Sekolah
            </label>
            <select
              id="fullday-form-unit"
              value={formFulldayUnitId}
              onChange={(e) => setFormFulldayUnitId(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
            >
              <option value={1}>KB</option>
              <option value={2}>RA</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="fullday-form-year" className="font-semibold text-slate-300 block">
              Tahun Angkatan
            </label>
            <input
              id="fullday-form-year"
              type="number"
              inputMode="numeric"
              min="2000"
              max="9999"
              value={formFulldayYear}
              onChange={(e) => setFormFulldayYear(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="fullday-form-fee" className="font-semibold text-slate-300 block">
              Biaya Fullday Bulanan (IDR)
            </label>
            <input
              id="fullday-form-fee"
              type="number"
              inputMode="numeric"
              min="0"
              required
              placeholder="Contoh: 250000"
              value={formFulldayFee}
              onChange={(e) => setFormFulldayFee(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800/80">
            <button
              type="button"
              onClick={() => setIsFulldayModalOpen(false)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-md transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
