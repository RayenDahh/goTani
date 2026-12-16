import { Router, type Request } from "express";

import {
    requireAuth,
    type AuthenticatedRequest
} from "../middleware/requireAuth.js";

const router = Router();

router.get(
    "/",
    requireAuth,
    async (req: Request, res) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        try {
            const { data: profile, error } = await supabase
                .from("profiles")
                .select(
                    "id, email, nama_lengkap, nomor_telepon, bahasa, foto_url, metode_masuk, created_at"
                )
                .eq("id", userId)
                .maybeSingle();

            if (error) {
                console.error("Gagal mengambil profil:", error.message);

                return res.status(500).json({
                    status: "error",
                    error: {
                        code: "INTERNAL_ERROR",
                        message: "Gagal mengambil data profil.",
                        detail: null
                    }
                });
            }

            if (!profile) {
                return res.status(404).json({
                    status: "error",
                    error: {
                        code: "PROFIL_NOT_FOUND",
                        message: "Profil tidak ditemukan.",
                        detail: null
                    }
                });
            }

            return res.status(200).json({
                status: "success",
                data: {
                    user_id: profile.id,
                    email: profile.email,
                    nama_lengkap: profile.nama_lengkap,
                    nomor_telepon: profile.nomor_telepon,
                    bahasa: profile.bahasa,
                    foto_url: profile.foto_url,
                    metode_masuk: profile.metode_masuk,
                    dibuat_pada: profile.created_at
                }
            });

        } catch (error) {
            console.error("Kesalahan endpoint profil:", error);

            return res.status(500).json({
                status: "error",
                error: {
                    code: "INTERNAL_ERROR",
                    message: "Terjadi kesalahan pada server.",
                    detail: null
                }
            });
        }
    }
);

router.patch(
    "/",
    requireAuth,
    async (req: Request, res) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        try {
            const body: unknown = req.body;

            if (
                !body ||
                typeof body !== "object" ||
                Array.isArray(body)
            ) {
                return res.status(422).json({
                    status: "error",
                    error: {
                        code: "VALIDATION_ERROR",
                        message: "Data profil tidak valid.",
                        detail: null
                    }
                });
            }

            const input = body as Record<string, unknown>;
            const allowedFields = [
                "nama_lengkap",
                "nomor_telepon",
                "bahasa",
                "foto_url"
            ];

            const keys = Object.keys(input);

            if (
                keys.length === 0 ||
                keys.some(key => !allowedFields.includes(key))
            ) {
                return res.status(422).json({
                    status: "error",
                    error: {
                        code: "VALIDATION_ERROR",
                        message: "Data profil tidak valid.",
                        detail: null
                    }
                });
            }

            const updates: {
                nama_lengkap?: string;
                nomor_telepon?: string | null;
                bahasa?: "id" | "en";
                foto_url?: string | null;
            } = {};

            if ("nama_lengkap" in input) {
                if (
                    typeof input.nama_lengkap !== "string" ||
                    !input.nama_lengkap.trim()
                ) {
                    return res.status(422).json({
                        status: "error",
                        error: {
                            code: "VALIDATION_ERROR",
                            message: "Nama lengkap tidak valid.",
                            detail: null
                        }
                    });
                }

                updates.nama_lengkap = input.nama_lengkap.trim();
            }

            if ("nomor_telepon" in input) {
                const value = input.nomor_telepon;

                if (value !== null && typeof value !== "string") {
                    return res.status(422).json({
                        status: "error",
                        error: {
                            code: "VALIDATION_ERROR",
                            message: "Nomor telepon tidak valid.",
                            detail: null
                        }
                    });
                }

                updates.nomor_telepon =
                    typeof value === "string" ? value.trim() : null;
            }

            if ("bahasa" in input) {
                if (input.bahasa !== "id" && input.bahasa !== "en") {
                    return res.status(422).json({
                        status: "error",
                        error: {
                            code: "VALIDATION_ERROR",
                            message: "Bahasa tidak valid.",
                            detail: null
                        }
                    });
                }

                updates.bahasa = input.bahasa;
            }

            if ("foto_url" in input) {
                const value = input.foto_url;

                if (value === null) {
                    updates.foto_url = null;
                } else if (typeof value !== "string") {
                    return res.status(422).json({
                        status: "error",
                        error: {
                            code: "VALIDATION_ERROR",
                            message: "Foto profil tidak valid.",
                            detail: null
                        }
                    });
                } else {
                    const path = value.trim();
                    const segments = path.split("/");

                    const validPath =
                        path.startsWith(`${userId}/`) &&
                        path.length <= 1024 &&
                        segments.length >= 2 &&
                        segments.every(
                            segment =>
                                segment.length > 0 &&
                                segment !== "." &&
                                segment !== ".."
                        ) &&
                        !path.includes("\\") &&
                        !path.includes("?") &&
                        !path.includes("#");

                    if (!validPath) {
                        return res.status(422).json({
                            status: "error",
                            error: {
                                code: "VALIDATION_ERROR",
                                message: "Path foto harus menggunakan folder milik Anda.",
                                detail: null
                            }
                        });
                    }

                    updates.foto_url = path;
                }
            }

            const { data: profile, error } = await supabase
                .from("profiles")
                .update(updates)
                .eq("id", userId)
                .select(
                    "id, email, nama_lengkap, nomor_telepon, bahasa, foto_url, metode_masuk, created_at"
                )
                .maybeSingle();

            if (error) {
                console.error("Gagal memperbarui profil:", error.message);

                return res.status(500).json({
                    status: "error",
                    error: {
                        code: "INTERNAL_ERROR",
                        message: "Gagal memperbarui profil.",
                        detail: null
                    }
                });
            }

            if (!profile) {
                return res.status(404).json({
                    status: "error",
                    error: {
                        code: "PROFIL_NOT_FOUND",
                        message: "Profil tidak ditemukan.",
                        detail: null
                    }
                });
            }

            return res.status(200).json({
                status: "success",
                data: {
                    user_id: profile.id,
                    email: profile.email,
                    nama_lengkap: profile.nama_lengkap,
                    nomor_telepon: profile.nomor_telepon,
                    bahasa: profile.bahasa,
                    foto_url: profile.foto_url,
                    metode_masuk: profile.metode_masuk,
                    dibuat_pada: profile.created_at
                }
            });

        } catch (error) {
            console.error("Kesalahan update profil:", error);

            return res.status(500).json({
                status: "error",
                error: {
                    code: "INTERNAL_ERROR",
                    message: "Terjadi kesalahan pada server.",
                    detail: null
                }
            });
        }
    }
);

export default router;