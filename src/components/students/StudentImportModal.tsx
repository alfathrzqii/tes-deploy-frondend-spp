import type React from "react";
import { useId } from "react";
import { Upload, Info, CheckCircle2, X } from "lucide-react";
import ModalDialog from "@/components/ModalDialog";
import { formatRupiah } from "@/lib/formatters";
import type { StudentImportResult } from "@/services/studentService";

interface ImportPreviewRow {
  nama?: string;
  nis?: string;
  kelas?: string;
  nama_ortu?: string;
  hp_ortu?: string;
  diskon?: number | string;
}

interface StudentImportModalProps {
  isOpen: boolean;
  csvText: string;
  uploadedFileName: string;
  parsedRows: ImportPreviewRow[] | null;
  importLoading: boolean;
  importResult: StudentImportResult | null;
  onCsvTextChange: (value: string) => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onResetFile: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export default function StudentImportModal({
  isOpen,
  csvText,
  uploadedFileName,
  parsedRows,
  importLoading,
  importResult,
  onCsvTextChange,
  onFileUpload,
  onResetFile,
  onSubmit,
  onClose,
}: StudentImportModalProps) {
  const titleId = useId();
  const csvTextareaId = useId();

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      dismissible={!importLoading}
      ariaLabelledBy={titleId}
      dialogClassName="w-full max-w-2xl"
      panelClassName="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative max-h-[90dvh] overflow-y-auto text-xs text-slate-100 animate-scale-up"
    >
      <button
        type="button"
        onClick={onClose}
        disabled={importLoading}
        aria-label="Tutup dialog import data siswa"
        className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>

      <h2 id={titleId} className="text-sm font-bold text-white mb-4 flex items-center gap-2 pr-6">
        <Upload className="w-4 h-4 text-indigo-400" aria-hidden="true" />
        Import Data Siswa via CSV / Excel
      </h2>

        <div className="bg-slate-950/80 border border-slate-850 p-4 rounded-xl mb-4 space-y-2">
          <p className="font-semibold text-slate-300 flex items-center gap-1.5">
            <Info className="w-4 h-4 text-indigo-400" /> Panduan Import File:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-slate-400 text-[11px]">
            <li>
              Dukungan file: <b>Excel (.xlsx, .xls)</b> atau <b>CSV (.csv)</b>.
            </li>
            <li>
              Kolom yang dibaca: <b>Nama Siswa</b>, <b>Kelas</b>, <b>Nama Orang Tua</b>, <b>Telp</b>
              , <b>Besaran spp</b>, <b>Diskon spp</b>, dan <b>NISN/NIS</b> (opsional).
            </li>
            <li>
              Jika <b>NISN/NIS</b> kosong, NIS akan otomatis digenerate (contoh: `1001`).
            </li>
            <li>
              Jika <b>No. Telp Wali</b> kosong, nomor dummy unik akan otomatis dibuatkan.
            </li>
            <li>
              Diskon SPP disimpan dalam satuan <b>Rupiah (Rp)</b> (contoh: <code>25000</code> atau{" "}
              <code>50.000</code>). Nilai persentase (mis. <code>10%</code> atau{" "}
              <i>&quot;kakak beradik&quot;</i>) dikonversi otomatis ke Rupiah jika kolom{" "}
              <b>Besaran SPP</b> ikut diisi.
            </li>
          </ul>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4 items-center">
            <label className="w-full sm:w-auto px-4 py-2 border border-slate-800 hover:border-slate-700 bg-slate-950 text-slate-300 rounded-lg text-center font-semibold transition-all cursor-pointer inline-flex items-center justify-center gap-2">
              <Upload className="w-3.5 h-3.5" /> Pilih File CSV / Excel
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={onFileUpload}
                className="hidden"
              />
            </label>
            {uploadedFileName && (
              <span className="text-[11px] text-emerald-400 font-semibold truncate max-w-xs">
                {uploadedFileName}
              </span>
            )}
            <span className="text-[10px] text-slate-500">
              Atau tempel data CSV manual di bawah ini.
            </span>
          </div>

          {!parsedRows && (
            <div className="space-y-1.5">
              <label htmlFor={csvTextareaId} className="font-semibold text-slate-300 block">
                Teks CSV Data Siswa
              </label>
              <textarea
                id={csvTextareaId}
                name="csvText"
                rows={6}
                placeholder={
                  "nis,nama,kelas,unit,angkatan,diskon,tanggal_lahir,nama_ortu,hp_ortu,email_ortu\n1234,Ananda Pradana,6A,SD,2024,0,12-10-2014,Agus Pradana,089999999999,agus@test.com"
                }
                value={csvText}
                onChange={(e) => onCsvTextChange(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white p-3 rounded-lg font-mono placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
              />
            </div>
          )}

          {parsedRows && parsedRows.length > 0 && (
            <div className="bg-slate-950 border border-indigo-500/20 p-4 rounded-xl space-y-2">
              <p className="font-bold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Preview Data ({parsedRows.length} baris siap diimport):
              </p>
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="student-import-preview-caption"
                className="text-[10px] text-slate-400 max-h-48 overflow-y-auto border border-slate-900 rounded p-2.5 bg-slate-950/40"
              >
                <table className="w-full text-left">
                  <caption id="student-import-preview-caption" className="visually-hidden">
                    Pratinjau data siswa yang akan diimpor
                  </caption>
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500">
                      <th scope="col" className="pb-1 font-semibold">Nama Siswa</th>
                      <th scope="col" className="pb-1 font-semibold">NIS</th>
                      <th scope="col" className="pb-1 font-semibold">Kelas</th>
                      <th scope="col" className="pb-1 font-semibold">Nama Wali</th>
                      <th scope="col" className="pb-1 font-semibold">No HP</th>
                      <th scope="col" className="pb-1 font-semibold">Diskon (Rp)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedRows.slice(0, 5).map((row, i) => (
                      <tr key={i} className="border-b border-slate-900/50">
                        <td className="py-1 max-w-[120px] truncate text-slate-200">{row.nama}</td>
                        <td className="py-1 font-mono text-indigo-300">{row.nis}</td>
                        <td className="py-1">{row.kelas}</td>
                        <td className="py-1 max-w-[100px] truncate text-slate-300">
                          {row.nama_ortu}
                        </td>
                        <td className="py-1 font-mono">{row.hp_ortu}</td>
                        <td className="py-1 text-amber-400 font-bold">
                          {formatRupiah(Number(row.diskon || 0))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsedRows.length > 5 && (
                  <p className="text-[9px] text-slate-500 italic mt-2 text-center">
                    ... dan {parsedRows.length - 5} data lainnya.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onResetFile}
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
                <span className="text-emerald-400">
                  Berhasil: {importResult.successCount} baris
                </span>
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
              onClick={onClose}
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
    </ModalDialog>
  );
}
