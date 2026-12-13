import { fromSupabaseUrl } from "@supabase/server";

import {
    createContextClient,
    verifyAuth
} from "@supabase/server/core";

import type {
    NextFunction,
    Request,
    RequestHandler,
    Response
} from "express";

export interface AuthContext {
    userId: string;
    email: string | null;
    accessToken: string;
    supabase: ReturnType<typeof createContextClient<any>>;
}

export interface AuthenticatedRequest extends Request {
    authContext: AuthContext;
}

function sendAuthError(
    res: Response,
    status: number,
    code: "UNAUTHORIZED" | "INTERNAL_ERROR",
    message: string
) {
    return res.status(status).json({
        status: "error",
        error: {
            code,
            message,
            detail: null
        }
    });
}

export const requireAuth: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const supabaseUrl = process.env.SUPABASE_URL;
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !publishableKey) {
        return sendAuthError(
            res,
            500,
            "INTERNAL_ERROR",
            "Konfigurasi autentikasi server belum lengkap."
        );
    }

    const authorization = req.get("authorization");

    if (!authorization) {
        return sendAuthError(
            res,
            401,
            "UNAUTHORIZED",
            "Silakan masuk terlebih dahulu."
        );
    }

    const env = {
        url: supabaseUrl,
        publishableKeys: {
            default: publishableKey
        }
    };

    try {
        const authRequest = new Request(
            `${supabaseUrl.replace(/\/+$/, "")}/auth/v1`,
            {
                method: "GET",
                headers: {
                    authorization,
                    apikey: publishableKey
                }
            }
        );

        const { data: auth, error } = await verifyAuth(
            authRequest,
            {
                auth: "user",
                issuer: fromSupabaseUrl(supabaseUrl),
                audience: "authenticated",
                env
            }
        );

        if (error) {
            console.error("[AUTH] Verifikasi JWT gagal:", {
                code: error.code,
                status: error.status,
                message: error.message
            });

            if (error.status >= 500) {
                return sendAuthError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Layanan autentikasi sedang bermasalah."
                );
            }

            return sendAuthError(
                res,
                401,
                "UNAUTHORIZED",
                "Token autentikasi tidak valid atau sudah kedaluwarsa."
            );
        }

        if (!auth.token || !auth.userClaims?.id) {
            return sendAuthError(
                res,
                401,
                "UNAUTHORIZED",
                "Identitas pengguna tidak ditemukan."
            );
        }

        const supabase = createContextClient({
            auth: {
                token: auth.token,
                keyName: auth.keyName
            },
            env
        });

        const authenticatedReq = req as AuthenticatedRequest;

        authenticatedReq.authContext = {
            userId: auth.userClaims.id,
            email: auth.userClaims.email ?? null,
            accessToken: auth.token,
            supabase
        };

        return next();

    } catch (error) {
        console.error(
            "[AUTH] Kesalahan internal:",
            error instanceof Error ? error.message : "Unknown error"
        );

        return sendAuthError(
            res,
            500,
            "INTERNAL_ERROR",
            "Terjadi kesalahan pada proses autentikasi."
        );
    }
};