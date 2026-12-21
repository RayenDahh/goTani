import { timingSafeEqual } from "node:crypto";

import type {
    NextFunction,
    Request,
    RequestHandler,
    Response
} from "express";

function sendInternalError(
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

export const requireInternalKey: RequestHandler = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const expectedKey = process.env.INTERNAL_API_KEY;

    if (!expectedKey) {
        console.error(
            "[INTERNAL AUTH] INTERNAL_API_KEY belum dikonfigurasi."
        );

        return sendInternalError(
            res,
            500,
            "INTERNAL_ERROR",
            "Konfigurasi autentikasi internal belum tersedia."
        );
    }

    const providedKey = req.get("X-Internal-Key");

    if (!providedKey) {
        return sendInternalError(
            res,
            401,
            "UNAUTHORIZED",
            "Akses internal tidak diizinkan."
        );
    }

    const expectedBuffer = Buffer.from(expectedKey, "utf8");
    const providedBuffer = Buffer.from(providedKey, "utf8");

    const valid =
        expectedBuffer.length === providedBuffer.length &&
        timingSafeEqual(expectedBuffer, providedBuffer);

    if (!valid) {
        return sendInternalError(
            res,
            401,
            "UNAUTHORIZED",
            "Kunci akses internal tidak valid."
        );
    }

    return next();
};
