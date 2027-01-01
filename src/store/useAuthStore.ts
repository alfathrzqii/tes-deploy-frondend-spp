import { create } from "zustand";
import { api, setUnauthorizedHandler } from "@/lib/api";

export interface UserProfile {
  id: number;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  role: "SUPER_ADMIN" | "UNIT_ADMIN" | "WALI_KELAS" | "PARENT";
  schoolUnitId: number | null;
  className: string | null;
  mustChangePassword?: boolean;
}

interface AuthState {
  user: UserProfile | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
  login: (identifier: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<UserProfile>;
  fetchMe: () => Promise<UserProfile | null>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  loading: false,
  error: null,

  login: async (identifier, password) => {
    set({ loading: true, error: null });
    try {
      const response = await api.post("/auth/login", {
        phoneNumber: identifier,
        identifier,
        password,
      });
      const { data } = response.data;
      set({ user: data, isAuthenticated: true, loading: false });
      return data;
    } catch (error: any) {
      const message = error.response?.data?.message || "Email/Nomor HP atau password salah";
      set({ error: message, loading: false });
      throw new Error(message);
    }
  },

  logout: async () => {
    set({ loading: true });
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Failed backend logout call, clearing local state anyway", error);
    } finally {
      set({ user: null, isAuthenticated: false, loading: false });
    }
  },

  logoutAll: async () => {
    set({ loading: true });
    try {
      await api.post("/auth/logout-all");
    } catch (error) {
      console.error("Failed backend logout-all call, clearing local state anyway", error);
    } finally {
      set({ user: null, isAuthenticated: false, loading: false });
    }
  },

  changePassword: async (currentPassword, newPassword) => {
    const response = await api.post("/auth/change-password", {
      currentPassword,
      newPassword,
    });
    const { data } = response.data;
    set({ user: data, isAuthenticated: true });
    return data;
  },

  fetchMe: async () => {
    set({ loading: true, error: null });
    try {
      const response = await api.get("/auth/me");
      const { data } = response.data;
      set({ user: data, isAuthenticated: true, loading: false });
      return data;
    } catch {
      set({ user: null, isAuthenticated: false, loading: false });
      return null;
    }
  },

  clearError: () => set({ error: null }),
}));

setUnauthorizedHandler(() => {
  useAuthStore.setState({ user: null, isAuthenticated: false, loading: false });
});
