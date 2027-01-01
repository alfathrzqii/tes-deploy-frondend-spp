import { api } from "@/lib/api";

export interface StudentRecord {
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

export interface SdExtracurricularItem {
  id: number;
  name: string;
  fee: number;
}

export interface StudentQueryParams {
  search?: string;
  schoolUnitId?: number | null;
  className?: string | null;
  excludePpdb?: string;
  status?: string;
  discount?: string;
}

export interface CreateStudentPayload {
  studentNumber: string;
  name: string;
  className: string;
  schoolUnitId: number;
  enrollmentYear: number;
  discountAmount: number;
  discountEquipment: number;
  discountExtracurricular: number;
  registrationStatus: string;
  isFullday: boolean;
  birthDate: string | null;
  parentName: string;
  parentEmail: string | null;
  parentPhoneNumber: string;
  sdExtracurricularIds: number[];
}

export type UpdateStudentPayload = Omit<CreateStudentPayload, "studentNumber">;

export interface StudentImportResult {
  successCount: number;
  failedCount: number;
  errors: string[];
}

export const studentService = {
  async fetchAll(params?: StudentQueryParams): Promise<StudentRecord[]> {
    const response = await api.get("/students", params ? { params } : undefined);
    return response.data.data || [];
  },

  async fetchSdExtracurriculars(): Promise<SdExtracurricularItem[]> {
    const response = await api.get("/sd-extracurriculars");
    return response.data.data || [];
  },

  async create(payload: CreateStudentPayload): Promise<{ message?: string }> {
    const response = await api.post("/students", payload);
    return response.data;
  },

  async update(id: number, payload: UpdateStudentPayload): Promise<{ message?: string }> {
    const response = await api.put(`/students/${id}`, payload);
    return response.data;
  },

  async updateStatus(id: number, status: "ACTIVE" | "CANCELED"): Promise<{ message?: string }> {
    const response = await api.put(`/students/${id}`, { status });
    return response.data;
  },

  async remove(id: number): Promise<{ message?: string }> {
    const response = await api.delete(`/students/${id}`);
    return response.data;
  },

  async importRows(
    rows: Record<string, unknown>[]
  ): Promise<{ success: boolean; message: string; data: StudentImportResult }> {
    const response = await api.post("/students/import", { rows });
    return response.data;
  },
};
