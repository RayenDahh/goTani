import { collectDiskatanData } from "../services/diskatan.service.js";

async function main() {
    console.log("====================================");
    console.log("       goTani DISKATAN COLLECTOR");
    console.log("====================================");
    console.log("Mengambil data dari website DISKATAN...\n");

    const result = await collectDiskatanData();

    console.log("Status pengambilan:", result.httpStatus);
    console.log("Sumber:", result.sourceUrl);
    console.log("Waktu pengambilan:", result.fetchedAt);
    console.log("Ukuran HTML:", result.htmlSize, "karakter");

    console.log("\n========== HASIL EKSTRAKSI ==========\n");

    for (const dataset of result.datasets) {
        console.log(`Dataset: ${dataset.name}`);
        console.log("Jumlah record:", dataset.recordCount);
        console.log("Kategori:", dataset.topLevelKeys.join(", "));

        if (dataset.sampleRecord) {
        console.log(
            "Contoh record:",
            JSON.stringify(dataset.sampleRecord, null, 2)
        );
        }

        console.log("------------------------------------");
    }

    console.log("\nEkstraksi berhasil.");
    }

    main().catch((error: unknown) => {
    console.error("\nGagal mengambil data DISKATAN:");

    if (error instanceof Error) {
        console.error(error.message);
    } else {
        console.error("Terjadi kesalahan yang tidak diketahui.");
    }

    process.exitCode = 1;
});