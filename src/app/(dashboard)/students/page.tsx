import { useState, useEffect, useMemo } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { api } from "@/lib/api";
import { exportToCsv } from "@/lib/csvExporter";
import { formatRupiah } from "@/lib/formatters";
import { readSheet } from "read-excel-file/browser";
import {
  Plus,
  Edit2,
  Trash2,
  Users,
  Search,
  AlertCircle,
  X,
  CheckCircle2,
  Filter,
  FileSpreadsheet,
  Upload,
  Info
} from "lucide-react";

interface Student {
  id: number;
  studentNumber: string;
  name: string;
  className: string;
  schoolUnitId: number;
  parentId: number;
  enrollmentYear: number;
  discountAmount: number;
  discountEquipment: number;
  discountExtracurricular: number;
  registrationStatus: string;
  isFullday?: boolean;
  status: string;
  birthDate?: string | null;
  parent: {
    name: string;
    email: string | null;
    phoneNumber: string;
  };
  sdExtracurriculars?: { id: number; name: string; fee: number }[];
}

import { SCHOOL_UNITS, ALL_PRESET_CLASSES, getClassesByUnitId } from "@/lib/classConstants";

export default function StudentsPage() {
  const { user } = useAuthStore();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Draft Filters (form controls — only applied when user clicks "Terapkan Filter")
  const [searchTerm, setSearchTerm] = useState("");
  const [filterUnitId, setFilterUnitId] = useState<string>("all");
  const [filterClass, setFilterClass] = useState("");
  const [filterDiscount, setFilterDiscount] = useState<string>("all");
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    unitId: "all",
    className: "",
    discount: "all",
  });
  const [allDbStudents, setAllDbStudents] = useState<Student[]>([]);
  const [activeTab, setActiveTab] = useState<"active" | "ppdb" | "canceled">("active");

  const hasPendingFilterChanges =
    searchTerm.trim() !== appliedFilters.searchTerm ||
    filterUnitId !== appliedFilters.unitId ||
    filterClass !== appliedFilters.className ||
    filterDiscount !== appliedFilters.discount;

  const hasActiveFilters =
    Boolean(appliedFilters.searchTerm) ||
    appliedFilters.unitId !== "all" ||
    Boolean(appliedFilters.className) ||
    appliedFilters.discount !== "all" ||
    Boolean(searchTerm.trim()) ||
    filterUnitId !== "all" ||
    Boolean(filterClass) ||
    filterDiscount !== "all";

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  // CSV Import Modal State
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [importLoading, setImportLoading] = useState(false);
  const [importResult, setImportResult] = useState<{
    successCount: number;
    failedCount: number;
    errors: string[];
  } | null>(null);
  const [parsedRowsForImport, setParsedRowsForImport] = useState<any[] | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState("");

  // Form Fields
  const [formNis, setFormNis] = useState("");
  const [formName, setFormName] = useState("");
  const [formClassName, setFormClassName] = useState("");
  const [formUnitId, setFormUnitId] = useState<number>(3); // Default to SD (3)
  const [formYear, setFormYear] = useState<number>(new Date().getFullYear());
  const [formDiscount, setFormDiscount] = useState<number>(0);
  const [formDiscountEquipment, setFormDiscountEquipment] = useState<number>(0);
  const [formDiscountExtracurricular, setFormDiscountExtracurricular] = useState<number>(0);
  const [formRegistrationStatus, setFormRegistrationStatus] = useState<string>("BARU");
  const [formIsFullday, setFormIsFullday] = useState<boolean>(false);
  const [formBirthDate, setFormBirthDate] = useState(""); // Birth date (YYYY-MM-DD)
  const [formParentName, setFormParentName] = useState("");
  const [formParentEmail, setFormParentEmail] = useState("");
  const [formParentPhoneNumber, setFormParentPhoneNumber] = useState("");

  const [sdExtras, setSdExtras] = useState<{ id: number; name: string; fee: number }[]>([]);
  const [formSdExtracurricularIds, setFormSdExtracurricularIds] = useState<number[]>([]);

  const isUnitAdmin = user?.role === "UNIT_ADMIN";
  const isWaliKelas = user?.role === "WALI_KELAS";

  // Effective selected Unit ID (null if "all" / no unit selected)
  const effectiveUnitId = isUnitAdmin || isWaliKelas
    ? (user?.schoolUnitId || null)
    : (filterUnitId !== "all" ? Number(filterUnitId) : null);

  const fetchMasterStudentsForClasses = async () => {
    try {
      const response = await api.get("/students");
      setAllDbStudents(response.data.data || []);
    } catch (err) {
      console.error("Gagal mengambil master data siswa untuk kelas", err);
    }
  };

  const fetchSdExtras = async () => {
    try {
      const response = await api.get("/sd-extracurriculars");
      setSdExtras(response.data.data || []);
    } catch (err) {
      console.error("Gagal mengambil eskul SD", err);
    }
  };

  useEffect(() => {
    if (!isWaliKelas) {
      fetchMasterStudentsForClasses();
      fetchSdExtras();
    }
  }, [isWaliKelas]);

  // Reset filterClass whenever filterUnitId changes
  useEffect(() => {
    setFilterClass("");
  }, [filterUnitId]);

  // Compute available classes dynamically for the selected unit
  const currentUnitClasses = useMemo(() => {
    if (!effectiveUnitId) return [];

    const presetClasses = getClassesByUnitId(effectiveUnitId);
    
    // Custom/extra DB classes for students in this unit
    const dbClassesForUnit = allDbStudents
      .filter((s) => s.schoolUnitId === effectiveUnitId && s.className && s.className !== "PPDB")
      .map((s) => s.className);

    const combined = Array.from(new Set([...presetClasses, ...dbClassesForUnit]));
    return combined.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [effectiveUnitId, allDbStudents]);

  const fetchStudents = async (filtersToUse = appliedFilters) => {
    setLoading(true);
    setError(null);
    try {
      const params: any = {};
      if (filtersToUse.searchTerm.trim()) {
        params.search = filtersToUse.searchTerm.trim();
      }
      
      // Filter limits based on role
      if (isWaliKelas) {
        params.schoolUnitId = user?.schoolUnitId;
        params.className = user?.className;
      } else {
        if (isUnitAdmin) {
          params.schoolUnitId = user?.schoolUnitId;
        } else if (filtersToUse.unitId !== "all") {
          params.schoolUnitId = Number(filtersToUse.unitId);
        }
        
        if (activeTab === "ppdb") {
          params.className = "PPDB";
        } else if (activeTab === "active") {
          params.excludePpdb = "true";
          if (filtersToUse.className.trim()) {
            params.className = filtersToUse.className.trim();
          }
        } else if (activeTab === "canceled") {
          if (filtersToUse.className.trim()) {
            params.className = filtersToUse.className.trim();
          }
        }
      }

      if (activeTab === "canceled") {
        params.status = "CANCELED";
      } else {
        params.status = "ACTIVE";
      }

      if (filtersToUse.discount !== "all") {
        params.discount = filtersToUse.discount;
      }

      const response = await api.get("/students", { params });
      setStudents(response.data.data);
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal mengambil daftar data siswa");
    } finally {
      setLoading(false);
    }
  };

  // Fetch only when appliedFilters or activeTab changes (explicit Apply Filter)
  useEffect(() => {
    fetchStudents(appliedFilters);
  }, [appliedFilters, activeTab]);

  // Apply draft filters explicitly
  const handleApplyFilters = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const nextFilters = {
      searchTerm: searchTerm.trim(),
      unitId: filterUnitId,
      className: filterClass,
      discount: filterDiscount,
    };
    const isSame =
      nextFilters.searchTerm === appliedFilters.searchTerm &&
      nextFilters.unitId === appliedFilters.unitId &&
      nextFilters.className === appliedFilters.className &&
      nextFilters.discount === appliedFilters.discount;

    if (isSame) {
      fetchStudents(nextFilters);
    } else {
      setAppliedFilters(nextFilters);
    }
  };

  const handleResetFilters = () => {
    const emptyFilters = {
      searchTerm: "",
      unitId: "all",
      className: "",
      discount: "all",
    };
    setSearchTerm("");
    setFilterUnitId("all");
    setFilterClass("");
    setFilterDiscount("all");
    setAppliedFilters(emptyFilters);
  };

  const openCreateModal = () => {
    setModalMode("create");
    setSelectedStudent(null);
    setFormNis("");
    setFormName("");
    setFormClassName("");
    setFormUnitId(isUnitAdmin || isWaliKelas ? (user?.schoolUnitId || 3) : 3);
    setFormYear(new Date().getFullYear());
    setFormDiscount(0);
    setFormDiscountEquipment(0);
    setFormDiscountExtracurricular(0);
    setFormRegistrationStatus("BARU");
    setFormIsFullday(false);
    setFormBirthDate("");
    setFormParentName("");
    setFormParentEmail("");
    setFormParentPhoneNumber("");
    setFormSdExtracurricularIds([]);
    setIsModalOpen(true);
  };

  const openEditModal = (student: Student) => {
    setModalMode("edit");
    setSelectedStudent(student);
    setFormNis(student.studentNumber);
    setFormName(student.name);
    setFormClassName(student.className);
    setFormUnitId(student.schoolUnitId);
    setFormYear(student.enrollmentYear);
    setFormDiscount(student.discountAmount);
    setFormDiscountEquipment(student.discountEquipment || 0);
    setFormDiscountExtracurricular(student.discountExtracurricular || 0);
    setFormRegistrationStatus(student.registrationStatus || "BARU");
    setFormIsFullday(student.isFullday || false);
    setFormBirthDate(student.birthDate || "");
    setFormParentName(student.parent.name);
    setFormParentEmail(student.parent.email || "");
    setFormParentPhoneNumber(student.parent.phoneNumber || "");
    setFormSdExtracurricularIds(
      student.sdExtracurriculars ? student.sdExtracurriculars.map((e) => e.id) : []
    );
    setIsModalOpen(true);
  };

  const handleUpdateStatus = async (id: number, newStatus: "ACTIVE" | "CANCELED") => {
    if (actionLoadingId !== null) return;
    const actionText = newStatus === "CANCELED"
      ? "membatalkan pendaftaran siswa ini? Semua tagihan PENDING milik siswa ini akan otomatis dihapus."
      : "mengaktifkan kembali siswa ini?";

    if (!confirm(`Apakah Anda yakin ingin ${actionText}`)) {
      return;
    }

    setError(null);
    setSuccessMsg(null);
    setActionLoadingId(id);
    try {
      const response = await api.put(`/students/${id}`, { status: newStatus });
      setSuccessMsg(response.data.message || "Status siswa berhasil diperbarui");
      fetchStudents();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal memperbarui status siswa");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setSuccessMsg(null);

    // Validate details
    if (!formName.trim() || !formParentName.trim() || !formParentPhoneNumber.trim()) {
      setError("Nama siswa, nama orang tua, dan nomor HP orang tua wajib diisi");
      return;
    }

    setIsSubmitting(true);
    try {
      if (modalMode === "create") {
        if (formNis.trim().length < 3 || formNis.trim().length > 50) {
          setError("Nomor induk/pendaftaran siswa harus terdiri dari 3 hingga 50 karakter");
          return;
        }

        const payload = {
          studentNumber: formNis.trim(),
          name: formName.trim(),
          className: formClassName.trim(),
          schoolUnitId: formUnitId,
          enrollmentYear: formYear,
          discountAmount: Number(formDiscount),
          discountEquipment: Number(formDiscountEquipment),
          discountExtracurricular: Number(formDiscountExtracurricular),
          registrationStatus: formRegistrationStatus,
          isFullday: formIsFullday,
          birthDate: formBirthDate || null,
          parentName: formParentName.trim(),
          parentEmail: formParentEmail.trim() || null,
          parentPhoneNumber: formParentPhoneNumber.trim(),
          sdExtracurricularIds: formSdExtracurricularIds,
        };
        const response = await api.post("/students", payload);
        setSuccessMsg(response.data.message || "Data siswa berhasil didaftarkan");
      } else if (modalMode === "edit" && selectedStudent) {
        const payload = {
          name: formName.trim(),
          className: formClassName.trim(),
          schoolUnitId: formUnitId,
          enrollmentYear: formYear,
          discountAmount: Number(formDiscount),
          discountEquipment: Number(formDiscountEquipment),
          discountExtracurricular: Number(formDiscountExtracurricular),
          registrationStatus: formRegistrationStatus,
          isFullday: formIsFullday,
          birthDate: formBirthDate || null,
          parentName: formParentName.trim(),
          parentEmail: formParentEmail.trim() || null,
          parentPhoneNumber: formParentPhoneNumber.trim(),
          sdExtracurricularIds: formSdExtracurricularIds,
        };
        const response = await api.put(`/students/${selectedStudent.id}`, payload);
        setSuccessMsg(response.data.message || "Data siswa berhasil diperbarui");
      }
      setIsModalOpen(false);
      fetchStudents();
      fetchMasterStudentsForClasses();
    } catch (err: any) {
      const serverMsg = err.response?.data?.message;
      const validationErrors = err.response?.data?.errors;
      if (validationErrors && Array.isArray(validationErrors)) {
        const detailMsg = validationErrors.map((e: any) => `${e.field.replace("body.", "")}: ${e.message}`).join(", ");
        setError(`${serverMsg} (${detailMsg})`);
      } else {
        setError(serverMsg || "Gagal menyimpan data siswa");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (actionLoadingId !== null) return;
    if (!confirm("Apakah Anda yakin ingin menghapus data siswa ini? Semua invoice/tagihan terkait akan terpengaruh.")) {
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setActionLoadingId(id);
    try {
      const response = await api.delete(`/students/${id}`);
      setSuccessMsg(response.data.message || "Data siswa berhasil dihapus");
      fetchStudents();
      fetchMasterStudentsForClasses();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menghapus data siswa");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Helper to parse CSV text into objects dynamically detecting delimiters and header row
  const parseCsvText = (text: string) => {
    const cleanText = text.replace(/[\uFEFF\u00A0]/g, "").trim();
    const lines = cleanText.split(/\r?\n/).map(line => line.trim()).filter(line => line.length > 0);
    if (lines.length < 2) {
      throw new Error("CSV minimal harus memiliki baris header dan satu baris data");
    }

    // Detect header row index (bypass title rows)
    let headerRowIndex = 0;
    for (let r = 0; r < Math.min(lines.length, 10); r++) {
      const rowText = lines[r].toLowerCase();
      if (rowText.includes("nama") || rowText.includes("nis") || rowText.includes("siswa") || rowText.includes("hp") || rowText.includes("telp") || rowText.includes("wali")) {
        headerRowIndex = r;
        break;
      }
    }

    // Detect delimiter
    const firstLine = lines[headerRowIndex];
    let delimiter = ",";
    if (firstLine.includes("\t")) {
      delimiter = "\t";
    } else if (firstLine.includes(";")) {
      delimiter = ";";
    }

    // Helper to parse CSV line respecting quotes
    const parseLine = (line: string, delim: string) => {
      const result: string[] = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === delim && !inQuotes) {
          result.push(current.trim().replace(/^["']|["']$/g, ""));
          current = "";
        } else {
          current += char;
        }
      }
      result.push(current.trim().replace(/^["']|["']$/g, ""));
      return result;
    };

    const headers = parseLine(lines[headerRowIndex], delimiter).map(h => h.toLowerCase().trim());
    const parsedRows: any[] = [];
    for (let i = headerRowIndex + 1; i < lines.length; i++) {
      const columns = parseLine(lines[i], delimiter);
      const rowData: any = {};
      headers.forEach((header, index) => {
        if (header) {
          rowData[header] = columns[index] || "";
        }
      });
      parsedRows.push(rowData);
    }
    return parsedRows;
  };

  // Mapping Excel or CSV keys to backend schema expectations
  const mapExcelToImportRows = (rows: any[]) => {
    return rows
      .map((row: any, index: number) => {
        const findVal = (prefixes: string[], excludeWords: string[] = []) => {
          const keys = Object.keys(row);

          // 1. Try exact match first
          for (const p of prefixes) {
            const cleanP = p.toLowerCase().replace(/\s+/g, "");
            const exactKey = keys.find(k => {
              const cleanK = k.toLowerCase().replace(/[^a-z0-9]/g, "");
              if (excludeWords.some(ex => cleanK.includes(ex))) return false;
              return cleanK === cleanP;
            });
            if (exactKey && row[exactKey] !== undefined && row[exactKey] !== null && row[exactKey].toString().trim() !== "") {
              return row[exactKey].toString().trim();
            }
          }

          // 2. Try includes match next
          for (const p of prefixes) {
            const cleanP = p.toLowerCase().replace(/\s+/g, "");
            const includesKey = keys.find(k => {
              const cleanK = k.toLowerCase().replace(/[^a-z0-9]/g, "");
              if (excludeWords.some(ex => cleanK.includes(ex))) return false;
              return cleanK.includes(cleanP);
            });
            if (includesKey && row[includesKey] !== undefined && row[includesKey] !== null && row[includesKey].toString().trim() !== "") {
              return row[includesKey].toString().trim();
            }
          }

          return "";
        };

        const rawNis = findVal(["nisn", "nis", "nomorinduk", "noinduk", "id"]);
        let name = findVal(["namasiswa", "namalengkap", "nama", "studentname", "siswa"], ["ortu", "wali", "parent", "ibu", "ayah"]);

        const className = findVal(["kelas", "classname", "class", "rombel", "rombongan"]);
        const tempatLahir = findVal(["tempatlahir", "tempattanggallahir"]);
        const tanggalLahir = findVal(["tanggallahir", "birthdate"]);
        const parentName = findVal(["namaorangtua", "namaortu", "parentname", "wali", "orangtua", "ibu", "ayah", "namawali"]);
        const rawPhone = findVal(["hportu", "parentphone", "nohp", "notelp", "nowa", "whatsapp", "wa", "telp", "phone", "hp", "kontak", "telepon", "handphone"]);
        const rawSpp = findVal(["besaranspp", "sppamount", "spp"]);
        const rawDiscount = findVal(["diskonspp", "diskon", "discount"]);
        const rawAngkatan = findVal(["angkatan", "enrollmentyear", "tahunmasuk", "tahunangkatan", "tahun", "year"]);

        // If Student Name column is missing, fallback to Parent/Guardian Name
        if (!name) {
          name = parentName || (row.nama ? row.nama.toString() : "");
        }

        // Skip completely empty rows (where both student name and parent name are missing)
        if (!name || name.toString().trim() === "") {
          return null;
        }

        // Automatic NIS if empty
        let nis = rawNis ? rawNis.toString().trim() : "";
        if (!nis) {
          const cleanClass = className ? className.toString().trim().toUpperCase() : "KB";
          const currentYear = new Date().getFullYear();
          const indexStr = String(index + 1).padStart(3, "0");
          nis = `${cleanClass}-${currentYear}-${indexStr}`;
        }

        // Clean Phone Number
        let parentPhoneNumber = "";
        if (rawPhone) {
          const clean = rawPhone.toString().trim().replace(/[^0-9]/g, "");
          if (clean) {
            parentPhoneNumber = clean.startsWith("8") ? "0" + clean : clean;
          }
        }
        if (!parentPhoneNumber) {
          parentPhoneNumber = `089999999${String(index + 1).padStart(3, "0")}`;
        }

        // Clean birth date
        let birthDateStr = "";
        if (tanggalLahir) {
          birthDateStr = tanggalLahir.toString().trim();
        }

        // Clean enrollment year
        let enrollmentYear = new Date().getFullYear();
        if (rawAngkatan) {
          const parsedYear = parseInt(rawAngkatan.toString().trim().replace(/[^0-9]/g, ""));
          if (!isNaN(parsedYear) && parsedYear >= 2000 && parsedYear <= 9999) {
            enrollmentYear = parsedYear;
          }
        }

        // Clean and parse SPP amount (no hardcoded fallback)
        let cleanSppStr = rawSpp ? rawSpp.toString().trim() : "";
        if (cleanSppStr.endsWith(",00") || cleanSppStr.endsWith(".00")) {
          cleanSppStr = cleanSppStr.slice(0, -3);
        }
        const sppAmount = Number(cleanSppStr.replace(/[^\d]/g, "")) || 0;

        // Parse discount amount in Rupiah (Rp); only convert percentage when "%" or "kakak beradik" is explicit and sppAmount > 0
        let discountAmount = 0;
        if (rawDiscount) {
          const valStr = rawDiscount.toString().trim().toLowerCase();
          if (valStr.includes("beradik") || valStr.includes("kakak")) {
            discountAmount = sppAmount > 0 ? Math.round(sppAmount * 0.1) : 0;
          } else if (valStr.includes("%")) {
            const pctVal = parseFloat(valStr.replace(/[^0-9.,]/g, "").replace(",", "."));
            if (!isNaN(pctVal) && pctVal > 0 && sppAmount > 0) {
              discountAmount = Math.round(sppAmount * (pctVal / 100));
            }
          } else {
            let cleanDiscountStr = valStr;
            if (cleanDiscountStr.endsWith(",00") || cleanDiscountStr.endsWith(".00")) {
              cleanDiscountStr = cleanDiscountStr.slice(0, -3);
            }
            const numVal = parseFloat(cleanDiscountStr.replace(/[^\d]/g, ""));
            if (!isNaN(numVal) && numVal > 0) {
              discountAmount = Math.round(numVal);
            }
          }
        }

        // Map class to unit
        let unitName = "SD";
        const rawUnit = findVal(["unit", "schoolunit", "unitsekolah", "jenjang", "lembaga"]);
        if (rawUnit) {
          const cleanUnitUpper = rawUnit.toString().trim().toUpperCase();
          if (cleanUnitUpper.includes("KB")) unitName = "KB";
          else if (cleanUnitUpper.includes("RA")) unitName = "RA";
          else if (cleanUnitUpper.includes("SD")) unitName = "SD";
          else if (cleanUnitUpper.includes("TPA")) unitName = "TPA";
        } else {
          const cleanClassUpper = className ? className.toString().toUpperCase() : "";
          if (cleanClassUpper.includes("KB")) {
            unitName = "KB";
          } else if (
            cleanClassUpper.includes("RA") || 
            /^A[1-4]$/.test(cleanClassUpper) || 
            /^B[1-4]$/.test(cleanClassUpper) ||
            cleanClassUpper.startsWith("RA-") ||
            cleanClassUpper === "A" ||
            cleanClassUpper === "B"
          ) {
            unitName = "RA";
          } else if (cleanClassUpper.includes("TPA")) {
            unitName = "TPA";
          }
        }

        return {
          nis,
          nama: name.toString().trim(),
          kelas: className || "KB",
          unit: unitName,
          angkatan: enrollmentYear,
          diskon: discountAmount,
          tanggal_lahir: birthDateStr,
          nama_ortu: parentName || `Orang Tua ${name}`,
          hp_ortu: parentPhoneNumber,
          email_ortu: `${parentPhoneNumber}@spp-parent.com`
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);
  };

  // Parsing CSV / Excel
  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportResult(null);
    setError(null);

    let rowsToImport: any[] = [];

    if (parsedRowsForImport && parsedRowsForImport.length > 0) {
      rowsToImport = parsedRowsForImport;
    } else {
      if (!csvText.trim()) {
        setError("Silakan pilih file atau tempel teks CSV terlebih dahulu");
        return;
      }

      try {
        const parsedCsvRows = parseCsvText(csvText);
        // Apply our Excel mapper cleanups to raw CSV inputs too
        rowsToImport = mapExcelToImportRows(parsedCsvRows);
      } catch (err: any) {
        setError(err.message || "Gagal mengurai data CSV");
        return;
      }
    }

    if (rowsToImport.length === 0) {
      setError("Tidak ada data valid yang siap diimport. Pastikan kolom Nama Siswa terisi.");
      return;
    }

    setImportLoading(true);
    try {
      const response = await api.post("/students/import", { rows: rowsToImport });
      
      if (response.data.success) {
        setImportResult(response.data.data);
        setSuccessMsg(response.data.message);
        setCsvText("");
        setParsedRowsForImport(null);
        setUploadedFileName("");
        fetchStudents();
        fetchMasterStudentsForClasses();
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || "Gagal melakukan import data siswa");
    } finally {
      setImportLoading(false);
    }
  };

  const formatExcelCellValue = (cell: unknown): string => {
    if (cell === null || cell === undefined) return "";
    if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
      const year = cell.getUTCFullYear();
      const month = String(cell.getUTCMonth() + 1).padStart(2, "0");
      const day = String(cell.getUTCDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    }
    return String(cell).trim();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    setUploadedFileName(file.name);
    setError(null);
    setImportResult(null);

    // If it's a CSV file, read it as text and parse it robustly
    if (lowerName.endsWith(".csv")) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const text = event.target?.result as string;
          const parsedCsvRows = parseCsvText(text);
          const mapped = mapExcelToImportRows(parsedCsvRows);
          setParsedRowsForImport(mapped);
        } catch (err: any) {
          setError("Gagal membaca file CSV: " + err.message);
          setParsedRowsForImport(null);
          setUploadedFileName("");
        }
      };
      reader.readAsText(file, "UTF-8");
      return;
    }

    if (lowerName.endsWith(".xls")) {
      setError(
        "Format Excel lama (.xls) tidak didukung demi keamanan. Silakan simpan ulang file sebagai .xlsx atau .csv di Excel / Google Sheets."
      );
      setParsedRowsForImport(null);
      setUploadedFileName("");
      return;
    }

    if (!lowerName.endsWith(".xlsx")) {
      setError("Format file tidak didukung. Gunakan file Excel (.xlsx) atau CSV (.csv).");
      setParsedRowsForImport(null);
      setUploadedFileName("");
      return;
    }

    // Modern Excel files (.xlsx) parsed securely via read-excel-file
    try {
      const rawMatrix = await readSheet(file);
      if (!rawMatrix || rawMatrix.length < 2) {
        throw new Error("File kosong atau tidak memiliki baris data");
      }

      // Detect header row dynamically to skip title rows
      let headerRowIndex = 0;
      for (let r = 0; r < Math.min(rawMatrix.length, 10); r++) {
        const rowCells = (rawMatrix[r] || []).map((cell) => formatExcelCellValue(cell).toLowerCase());
        const matchCount = rowCells.filter(
          (cell) =>
            cell.includes("nama") ||
            cell.includes("nis") ||
            cell.includes("siswa") ||
            cell.includes("kelas") ||
            cell.includes("hp") ||
            cell.includes("telp") ||
            cell.includes("wali") ||
            cell.includes("ortu")
        ).length;

        if (matchCount >= 2) {
          headerRowIndex = r;
          break;
        }
      }

      const headers = (rawMatrix[headerRowIndex] || []).map((cell) => formatExcelCellValue(cell));
      const rows: Record<string, string>[] = [];
      for (let r = headerRowIndex + 1; r < rawMatrix.length; r++) {
        const rawRow = rawMatrix[r] || [];
        const rowObj: Record<string, string> = {};
        let hasValue = false;
        headers.forEach((header, idx) => {
          if (!header) return;
          const val = formatExcelCellValue(rawRow[idx]);
          if (val !== "") hasValue = true;
          rowObj[header] = val;
        });
        if (hasValue) {
          rows.push(rowObj);
        }
      }

      if (rows.length === 0) {
        throw new Error("File kosong atau tidak dapat diurai");
      }

      const mapped = mapExcelToImportRows(rows);
      setParsedRowsForImport(mapped);
    } catch (err: any) {
      setError("Gagal membaca file Excel (.xlsx): " + (err?.message || "Format tidak valid"));
      setParsedRowsForImport(null);
      setUploadedFileName("");
    }
  };


  // Client-side CSV export
  const handleExportCsv = () => {
    const headers = [
      "NIS",
      "Nama Siswa",
      "Kelas",
      "Unit Sekolah",
      "Angkatan",
      "Diskon SPP (Rp)",
      "Tanggal Lahir",
      "Nama Wali",
      "No HP Wali",
      "Email Wali",
    ];
    const rows = students.map((s) => [
      s.studentNumber,
      s.name,
      s.className,
      getUnitName(s.schoolUnitId),
      s.enrollmentYear,
      s.discountAmount,
      s.birthDate || "",
      s.parent?.name || "",
      s.parent?.phoneNumber || "",
      s.parent?.email || "",
    ]);

    exportToCsv(`Data_Siswa_${new Date().toISOString().split("T")[0]}.csv`, headers, rows);
  };

  const getUnitName = (unitId: number) => {
    return SCHOOL_UNITS.find((u) => u.id === unitId)?.name || `Unit ${unitId}`;
  };



  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400" />
            Daftar Siswa {isWaliKelas && `Bimbingan Kelas ${user?.className || "-"}`}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isWaliKelas
              ? "Mode baca saja (read-only) untuk memantau daftar siswa bimbingan dan kontak wali kelas Anda."
              : "Manajemen pendaftaran siswa baru, wali murid, tanggal lahir (password default), dan migrasi kelas."}
          </p>
        </div>

        <div className="flex gap-2 self-start sm:self-auto flex-wrap">


          <button
            onClick={handleExportCsv}
            disabled={students.length === 0}
            className="inline-flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold shadow-md transition-all cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            Export CSV
          </button>
          
          {!isWaliKelas && (
            <button
              onClick={() => {
                setImportResult(null);
                setIsImportModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-3 py-2 bg-indigo-950/45 hover:bg-indigo-900/60 text-indigo-200 border border-indigo-500/20 rounded-xl text-xs font-semibold shadow-md transition-all cursor-pointer"
            >
              <Upload className="w-4 h-4 text-indigo-400" />
              Import CSV
            </button>
          )}

          {!isWaliKelas && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-500/10 hover:shadow-indigo-500/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Pendaftaran Baru
            </button>
          )}
        </div>
      </div>

      {/* Alerts */}
      {successMsg && (
        <div className="flex items-center gap-2 bg-emerald-950/40 border border-emerald-500/30 p-3 rounded-lg text-xs text-emerald-400 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 bg-red-950/40 border border-red-500/30 p-3 rounded-lg text-xs text-red-400 animate-fade-in">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      {!isWaliKelas && (
        <div className="flex border-b border-slate-800 gap-6 text-xs font-semibold">
          <button
            onClick={() => setActiveTab("active")}
            className={`pb-2.5 px-1 border-b-2 transition-all cursor-pointer ${
              activeTab === "active"
                ? "border-indigo-500 text-indigo-400 font-bold"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            Siswa Aktif
          </button>
          <button
            onClick={() => setActiveTab("ppdb")}
            className={`pb-2.5 px-1 border-b-2 transition-all cursor-pointer ${
              activeTab === "ppdb"
                ? "border-indigo-500 text-indigo-400 font-bold"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            Calon Siswa (PPDB)
          </button>
          <button
            onClick={() => setActiveTab("canceled")}
            className={`pb-2.5 px-1 border-b-2 transition-all cursor-pointer ${
              activeTab === "canceled"
                ? "border-indigo-500 text-indigo-400 font-bold"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            Siswa Batal / Gagal Bayar
          </button>
        </div>
      )}

      {/* Filters and search area */}
      <form
        onSubmit={handleApplyFilters}
        className="bg-slate-900/40 border border-slate-800/80 p-4 rounded-xl space-y-3 backdrop-blur-md"
      >
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* Search Bar */}
          <div className="relative w-full md:max-w-md">
            <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Cari siswa berdasarkan NIS atau Nama..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white pl-10 pr-4 py-2 rounded-lg text-xs placeholder:text-slate-650 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0 self-start md:self-auto">
            {/* School Unit filter (Hidden for Wali Kelas who is locked to their unit) */}
            {!isUnitAdmin && !isWaliKelas && (
              <div className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-[11px] font-medium text-slate-400">Unit:</span>
                <select
                  value={filterUnitId}
                  onChange={(e) => setFilterUnitId(e.target.value)}
                  className="bg-slate-950 border border-slate-800 text-slate-300 px-3 py-1.5 rounded-lg text-[11px] focus:outline-none focus:border-indigo-500 transition-colors"
                >
                  <option value="all">Semua Unit</option>
                  {SCHOOL_UNITS.map((u) => (
                    <option key={u.id} value={u.id}>
                      Unit {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Class filter (Hidden for Wali Kelas who is locked to their class) */}
            {!isWaliKelas && (
              <div className="flex items-center gap-2">
                <Filter className={`w-3.5 h-3.5 ${!effectiveUnitId ? "text-slate-700" : "text-slate-500"}`} />
                <span className={`text-[11px] font-medium ${!effectiveUnitId ? "text-slate-600" : "text-slate-400"}`}>
                  Kelas:
                </span>
                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  disabled={!effectiveUnitId}
                  className={`bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-[11px] focus:outline-none transition-colors ${
                    !effectiveUnitId
                      ? "opacity-50 cursor-not-allowed text-slate-600 border-slate-900 bg-slate-950/50"
                      : "text-slate-300 focus:border-indigo-500 cursor-pointer hover:border-slate-700"
                  }`}
                >
                  <option value="">
                    {!effectiveUnitId
                      ? "Pilih Unit Terlebih Dahulu"
                      : `Semua Kelas (${SCHOOL_UNITS.find((u) => u.id === effectiveUnitId)?.name || ""})`}
                  </option>
                  {currentUnitClasses.map((c) => (
                    <option key={c} value={c}>
                      Kelas {c}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Discount filter */}
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-[11px] font-medium text-slate-400">Diskon:</span>
              <select
                value={filterDiscount}
                onChange={(e) => setFilterDiscount(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-350 px-3 py-1.5 rounded-lg text-[11px] focus:outline-none focus:border-indigo-500 transition-colors"
              >
                <option value="all">Semua Siswa</option>
                <option value="yes">Memiliki Diskon</option>
                <option value="no">Tanpa Diskon</option>
              </select>
            </div>
          </div>
        </div>

        {/* Apply & Reset Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/60">
          <span className="text-[11px] text-slate-500">
            {hasPendingFilterChanges ? (
              <span className="text-amber-400 font-medium">
                Perubahan filter belum diterapkan — klik Terapkan Filter untuk memuat data.
              </span>
            ) : (
              "Atur filter di atas lalu klik Terapkan Filter untuk memperbarui daftar siswa."
            )}
          </span>
          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Reset
              </button>
            )}
            <button
              type="submit"
              disabled={loading}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50 ${
                hasPendingFilterChanges
                  ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 ring-2 ring-indigo-400/40"
                  : "bg-indigo-600/80 hover:bg-indigo-600 text-white"
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Terapkan Filter
            </button>
          </div>
        </div>
      </form>

      {/* Main Students Table */}
      <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur-md">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-xs text-slate-500 animate-pulse">
              Memuat data siswa...
            </div>
          ) : students.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              Tidak ada data siswa ditemukan.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 bg-slate-950/30 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  <th className="px-6 py-4">NIS (Student Number)</th>
                  <th className="px-6 py-4">Nama Siswa</th>
                  <th className="px-6 py-4">Unit / Kelas / Status</th>
                  <th className="px-6 py-4">Detail Potongan (Diskon)</th>
                  <th className="px-6 py-4">Wali Murid (Parent)</th>
                  {!isWaliKelas && <th className="px-6 py-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 text-xs text-slate-300">
                {students.map((student) => (
                  <tr
                    key={student.id}
                    className="hover:bg-slate-800/10 transition-colors"
                  >
                    <td className="px-6 py-4 font-mono font-medium text-slate-400">
                      {student.studentNumber}
                    </td>
                    <td className="px-6 py-4 font-semibold text-white">
                      {student.name}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1 items-start">
                        <div className="flex gap-1.5 items-center">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                            Unit {getUnitName(student.schoolUnitId)}
                          </span>
                          {student.className && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
                              Kelas {student.className}
                            </span>
                          )}
                          {student.registrationStatus === "BARU" && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-450 border border-emerald-500/20">
                              Baru
                            </span>
                          )}
                          {student.registrationStatus === "NAIK_KELAS" && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-500/10 text-sky-450 border border-sky-500/20">
                              Naik Kelas
                            </span>
                          )}
                          {student.registrationStatus === "TINGGAL_KELAS" && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-455 border border-rose-500/20">
                              Tinggal Kelas
                            </span>
                          )}
                          {student.isFullday && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                              FULLDAY
                            </span>
                          )}
                        </div>
                        {student.schoolUnitId === 3 && student.sdExtracurriculars && student.sdExtracurriculars.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {student.sdExtracurriculars.map((e) => (
                              <span
                                key={e.id}
                                className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-violet-500/10 text-violet-450 border border-violet-500/20"
                              >
                                {e.name}
                              </span>
                            ))}
                          </div>
                        )}
                        <span className="text-[10px] text-slate-400">
                          Angkatan {student.enrollmentYear} {student.birthDate ? `| Lahir: ${student.birthDate}` : ""}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1 items-start">
                        {student.discountAmount > 0 && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] uppercase px-1 py-0.2 rounded font-extrabold bg-blue-500/10 text-blue-450 border border-blue-500/20">SPP</span>
                            <span className="text-[10px] font-bold text-slate-300">{formatRupiah(student.discountAmount)}</span>
                          </div>
                        )}
                        {student.discountEquipment > 0 && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] uppercase px-1 py-0.2 rounded font-extrabold bg-purple-500/10 text-purple-450 border border-purple-500/20">Alat</span>
                            <span className="text-[10px] font-bold text-slate-300">{formatRupiah(student.discountEquipment)}</span>
                          </div>
                        )}
                        {student.discountExtracurricular > 0 && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] uppercase px-1 py-0.2 rounded font-extrabold bg-amber-500/10 text-amber-450 border border-amber-500/20">Ekskul</span>
                            <span className="text-[10px] font-bold text-slate-300">{formatRupiah(student.discountExtracurricular)}</span>
                          </div>
                        )}
                        {student.discountAmount === 0 && student.discountEquipment === 0 && student.discountExtracurricular === 0 && (
                          <span className="text-[10px] text-slate-500 font-medium">Tanpa Potongan</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-medium text-slate-300">{student.parent?.name}</span>
                        <span className="text-[10px] text-slate-500/80 font-mono mt-0.5">{student.parent?.phoneNumber}</span>
                        {student.parent?.email && (
                          <span className="text-[10px] text-slate-600 mt-0.5">{student.parent?.email}</span>
                        )}
                      </div>
                    </td>
                    {!isWaliKelas && (
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex gap-2">
                          {student.status === "ACTIVE" ? (
                            <button
                              onClick={() => handleUpdateStatus(student.id, "CANCELED")}
                              className="p-1.5 rounded-lg border border-slate-800 hover:border-amber-500/20 text-slate-400 hover:text-amber-400 transition-colors cursor-pointer"
                              title="Batalkan Pendaftaran"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleUpdateStatus(student.id, "ACTIVE")}
                              className="p-1.5 rounded-lg border border-slate-800 hover:border-emerald-500/20 text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer"
                              title="Aktifkan Kembali"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => openEditModal(student)}
                            className="p-1.5 rounded-lg border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                            title="Edit Siswa"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(student.id)}
                            className="p-1.5 rounded-lg border border-slate-800 hover:border-red-500/20 text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                            title="Hapus Siswa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* CSV Import Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in text-xs">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsImportModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <Upload className="w-4 h-4 text-indigo-400" />
              Import Data Siswa via CSV / Excel
            </h2>

            <div className="bg-slate-950/80 border border-slate-850 p-4 rounded-xl mb-4 space-y-2">
              <p className="font-semibold text-slate-300 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-indigo-400" /> Panduan Import File:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-slate-400 text-[11px]">
                <li>Dukungan file: <b>Excel (.xlsx, .xls)</b> atau <b>CSV (.csv)</b>.</li>
                <li>Kolom yang dibaca: <b>Nama Siswa</b>, <b>Kelas</b>, <b>Nama Orang Tua</b>, <b>Telp</b>, <b>Besaran spp</b>, <b>Diskon spp</b>, dan <b>NISN/NIS</b> (opsional).</li>
                <li>Jika <b>NISN/NIS</b> kosong, NIS akan otomatis digenerate (contoh: `1001`).</li>
                <li>Jika <b>No. Telp Wali</b> kosong, nomor dummy unik akan otomatis dibuatkan.</li>
                <li>Diskon SPP disimpan dalam satuan <b>Rupiah (Rp)</b> (contoh: <code>25000</code> atau <code>50.000</code>). Nilai persentase (mis. <code>10%</code> atau <i>"kakak beradik"</i>) dikonversi otomatis ke Rupiah jika kolom <b>Besaran SPP</b> ikut diisi.</li>
              </ul>
            </div>

            <form onSubmit={handleCsvImport} className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-4 items-center">
                <label className="w-full sm:w-auto px-4 py-2 border border-slate-800 hover:border-slate-700 bg-slate-950 text-slate-300 rounded-lg text-center font-semibold transition-all cursor-pointer inline-flex items-center justify-center gap-2">
                  <Upload className="w-3.5 h-3.5" /> Pilih File CSV / Excel
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                {uploadedFileName && (
                  <span className="text-[11px] text-emerald-400 font-semibold truncate max-w-xs">
                    {uploadedFileName}
                  </span>
                )}
                <span className="text-[10px] text-slate-500">Atau tempel data CSV manual di bawah ini.</span>
              </div>

              {!parsedRowsForImport && (
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-300">Teks CSV Data Siswa</label>
                  <textarea
                    rows={6}
                    placeholder="nis,nama,kelas,unit,angkatan,diskon,tanggal_lahir,nama_ortu,hp_ortu,email_ortu&#10;1234,Ananda Pradana,6A,SD,2024,0,12-10-2014,Agus Pradana,089999999999,agus@test.com"
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white p-3 rounded-lg font-mono placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              )}

              {parsedRowsForImport && parsedRowsForImport.length > 0 && (
                <div className="bg-slate-950 border border-indigo-500/20 p-4 rounded-xl space-y-2">
                  <p className="font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Preview Data ({parsedRowsForImport.length} baris siap diimport):
                  </p>
                  <div className="text-[10px] text-slate-400 max-h-48 overflow-y-auto border border-slate-900 rounded p-2.5 bg-slate-950/40">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-500">
                          <th className="pb-1 font-semibold">Nama Siswa</th>
                          <th className="pb-1 font-semibold">NIS</th>
                          <th className="pb-1 font-semibold">Kelas</th>
                          <th className="pb-1 font-semibold">Nama Wali</th>
                          <th className="pb-1 font-semibold">No HP</th>
                          <th className="pb-1 font-semibold">Diskon (Rp)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedRowsForImport.slice(0, 5).map((row, i) => (
                          <tr key={i} className="border-b border-slate-900/50">
                            <td className="py-1 max-w-[120px] truncate text-slate-200">{row.nama}</td>
                            <td className="py-1 font-mono text-indigo-300">{row.nis}</td>
                            <td className="py-1">{row.kelas}</td>
                            <td className="py-1 max-w-[100px] truncate text-slate-300">{row.nama_ortu}</td>
                            <td className="py-1 font-mono">{row.hp_ortu}</td>
                            <td className="py-1 text-amber-400 font-bold">{formatRupiah(Number(row.diskon || 0))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {parsedRowsForImport.length > 5 && (
                      <p className="text-[9px] text-slate-500 italic mt-2 text-center">
                        ... dan {parsedRowsForImport.length - 5} data lainnya.
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setParsedRowsForImport(null);
                      setUploadedFileName("");
                    }}
                    className="text-[10px] text-red-400 hover:text-red-300 underline font-medium cursor-pointer"
                  >
                    Hapus file / reset data
                  </button>
                </div>
              )}

              {importResult && (
                <div className="bg-slate-950 border border-slate-850 p-4 rounded-xl space-y-2">
                  <p className="font-bold text-white">Hasil Import:</p>
                  <div className="grid grid-cols-2 gap-3 text-[11px] font-semibold">
                    <span className="text-emerald-400">Berhasil: {importResult.successCount} baris</span>
                    <span className="text-red-400">Gagal: {importResult.failedCount} baris</span>
                  </div>
                  {importResult.errors.length > 0 && (
                    <div className="pt-2 border-t border-slate-900 mt-2 max-h-40 overflow-y-auto text-[10px] text-red-400 font-mono space-y-1">
                      {importResult.errors.map((err, i) => (
                        <p key={i}>{err}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsImportModalOpen(false);
                    setParsedRowsForImport(null);
                    setUploadedFileName("");
                  }}
                  className="px-4 py-2 border border-slate-800 hover:border-slate-700 text-slate-350 rounded-lg font-semibold transition-colors cursor-pointer"
                  disabled={importLoading}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold shadow-md transition-colors cursor-pointer flex items-center gap-1.5"
                  disabled={importLoading}
                >
                  {importLoading ? "Memproses..." : "Mulai Import"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal CRUD Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in text-xs">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h2 className="text-base font-bold text-white mb-6">
              {modalMode === "create" ? "Pendaftaran Siswa Baru" : "Edit Informasi Siswa"}
            </h2>

            <form onSubmit={handleSave} className="space-y-4">
              
              {/* NIS field */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-300">Nomor Induk Siswa (NIS)</label>
                {modalMode === "create" ? (
                  <input
                    type="text"
                    maxLength={50}
                    placeholder="Contoh: 1234 atau PPDB-2026-001"
                    value={formNis}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^a-zA-Z0-9_-]/g, "");
                      if (val.length <= 50) {
                        setFormNis(val);
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-750 focus:outline-none focus:border-indigo-500 transition-colors font-mono"
                  />
                ) : (
                  <div className="bg-slate-950/50 border border-slate-850 p-2.5 rounded-lg text-slate-400 font-mono">
                    {formNis}
                  </div>
                )}
              </div>

              {/* Student Name field */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-300">Nama Lengkap Siswa</label>
                <input
                  type="text"
                  placeholder="Nama Siswa"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-750 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              {/* Class Name field */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-300">Kelas</label>
                {isWaliKelas && modalMode === "create" ? (
                  <div className="bg-slate-950/50 border border-slate-850 p-2.5 rounded-lg text-slate-400">
                    {user?.className}
                  </div>
                ) : (
                  <select
                    value={formClassName}
                    onChange={(e) => setFormClassName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    <option value="PPDB">PPDB (Calon Siswa Baru)</option>
                    {getClassesByUnitId(formUnitId).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* School Unit selection */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-300">Unit Sekolah</label>
                {isUnitAdmin || isWaliKelas ? (
                  <div className="bg-slate-950/50 border border-slate-850 p-2.5 rounded-lg text-slate-400">
                    Unit {getUnitName(formUnitId)}
                  </div>
                ) : (
                  <select
                    value={formUnitId}
                    onChange={(e) => {
                      const nextUnitId = Number(e.target.value);
                      setFormUnitId(nextUnitId);
                      setFormClassName("");
                      if (nextUnitId !== 3) {
                        setFormSdExtracurricularIds([]);
                      }
                      if (nextUnitId !== 1 && nextUnitId !== 2) {
                        setFormIsFullday(false);
                        setFormDiscountEquipment(0);
                        setFormDiscountExtracurricular(0);
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    {SCHOOL_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Student birthdate field */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-300">Tanggal Lahir Siswa (Password default wali: DDMMYYYY)</label>
                <input
                  type="date"
                  value={formBirthDate}
                  onChange={(e) => setFormBirthDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                />
                <p className="text-[10px] text-slate-500">
                  Digunakan sebagai password awal akun wali baru (format DDMMYYYY). Jika dikosongkan, fallback ke <code>parent123</code>.
                </p>
              </div>

              {/* Enrollment Year field */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-300">Tahun Angkatan Masuk</label>
                <input
                  type="number"
                  min="2000"
                  max="9999"
                  value={formYear}
                  onChange={(e) => setFormYear(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              {/* SPP Discount Amount field */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-300">Nominal Diskon SPP (Rupiah)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="Contoh: 20000"
                  value={formDiscount}
                  onChange={(e) => setFormDiscount(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              {/* Status Pendaftaran field */}
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-300">Status Pendaftaran / Kenaikan</label>
                <select
                  value={formRegistrationStatus}
                  onChange={(e) => setFormRegistrationStatus(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                >
                  <option value="BARU">Baru (PPDB / Siswa Baru)</option>
                  <option value="NAIK_KELAS">Naik Kelas (Siswa Lama / Naik Jenjang)</option>
                  <option value="TINGGAL_KELAS">Tinggal Kelas</option>
                </select>
              </div>

              {/* Conditional Equipment & Extracurricular discounts for KB & RA */}
              {(formUnitId === 1 || formUnitId === 2) && (
                <>
                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Nominal Diskon Peralatan (Rupiah)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="Contoh: 50000"
                      value={formDiscountEquipment}
                      onChange={(e) => setFormDiscountEquipment(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Nominal Diskon Ekstrakurikuler (Rupiah)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="Contoh: 30000"
                      value={formDiscountExtracurricular}
                      onChange={(e) => setFormDiscountExtracurricular(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-2 bg-amber-500/10 p-3 rounded-xl border border-amber-500/20">
                    <input
                      type="checkbox"
                      id="isFulldayCheckbox"
                      checked={formIsFullday}
                      onChange={(e) => setFormIsFullday(e.target.checked)}
                      className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                    />
                    <label htmlFor="isFulldayCheckbox" className="font-semibold text-amber-300 cursor-pointer select-none text-xs">
                      Ikut Program Fullday (Opsional - KB & RA)
                    </label>
                  </div>
                </>
              )}

              {/* Optional SD Extracurricular selection */}
              {formUnitId === 3 && sdExtras.length > 0 && (
                <div className="bg-slate-950/60 p-4 border border-slate-850 rounded-xl space-y-3">
                  <h3 className="font-bold text-violet-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-violet-400"></span>
                    Program Ekstrakurikuler SD (Opsional)
                  </h3>
                  <p className="text-[10px] text-slate-400 mt-1">Pilih eskul yang diikuti oleh siswa ini:</p>
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    {sdExtras.map((item) => {
                      const isChecked = formSdExtracurricularIds.includes(item.id);
                      return (
                        <label
                          key={item.id}
                          className={`flex items-center gap-2 p-2 rounded-lg border text-slate-350 font-medium transition-all cursor-pointer ${
                            isChecked
                              ? "bg-violet-950/20 border-violet-500/30 text-violet-300"
                              : "bg-slate-900/40 border-slate-800 hover:border-slate-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setFormSdExtracurricularIds([...formSdExtracurricularIds, item.id]);
                              } else {
                                setFormSdExtracurricularIds(
                                  formSdExtracurricularIds.filter((id) => id !== item.id)
                                );
                              }
                            }}
                            className="rounded border-slate-800 text-violet-650 focus:ring-violet-500 cursor-pointer"
                          />
                          <div className="flex flex-col">
                            <span className="text-[11px] font-bold">{item.name}</span>
                            <span className="text-[9px] text-slate-500">{formatRupiah(item.fee)}</span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Parent Info Section */}
              <div className="pt-2 border-t border-slate-800/80 mt-4 space-y-3">
                <p className="font-bold text-white">Informasi Orang Tua / Wali Murid</p>
                
                    <div className="space-y-1.5">
                      <label className="font-semibold text-slate-300">Nama Lengkap Wali</label>
                      <input
                        type="text"
                        placeholder="Nama Orang Tua"
                        value={formParentName}
                        onChange={(e) => setFormParentName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-750 focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="font-semibold text-slate-300">No. HP Wali (ID Login)</label>
                      <input
                        type="text"
                        placeholder="Contoh: 08123456789"
                        value={formParentPhoneNumber}
                        onChange={(e) => setFormParentPhoneNumber(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-750 focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="font-semibold text-slate-300">Email Wali (Opsional)</label>
                      <input
                        type="email"
                        placeholder="wali@example.com"
                        value={formParentEmail}
                        onChange={(e) => setFormParentEmail(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-750 focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                    </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex gap-3 justify-end pt-4 border-t border-slate-800/60 mt-6">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-lg font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium shadow-md shadow-indigo-500/10 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting
                    ? "Menyimpan..."
                    : modalMode === "create"
                    ? "Daftarkan Siswa"
                    : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


    </div>
  );
}
