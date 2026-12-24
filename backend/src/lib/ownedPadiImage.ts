export function extractOwnedPadiImagePath(
    imageUrl: string,
    supabaseUrl: string,
    userId: string
): string | null {
    try {
        const suppliedUrl = new URL(imageUrl);
        const projectUrl = new URL(supabaseUrl);
        const prefix = "/storage/v1/object/sign/padi/";

        if (
            suppliedUrl.origin !== projectUrl.origin ||
            !suppliedUrl.pathname.startsWith(prefix) ||
            !suppliedUrl.searchParams.get("token")
        ) {
            return null;
        }

        const imagePath = decodeURIComponent(
            suppliedUrl.pathname.slice(prefix.length)
        );
        const segments = imagePath.split("/");

        if (
            !imagePath.startsWith(`${userId}/`) ||
            segments.length < 2 ||
            segments.some(segment =>
                !segment ||
                segment === "." ||
                segment === ".." ||
                segment.includes("\\") ||
                segment.includes("\0")
            )
        ) {
            return null;
        }

        return imagePath;
    } catch {
        return null;
    }
}
