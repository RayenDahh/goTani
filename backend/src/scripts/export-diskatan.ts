import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { collectDiskatanData } from "../services/diskatan.service.js";

async function main() {
  console.log("Mengambil dataset DISKATAN...");

  const result = await collectDiskatanData();

  const outputDirectory = join(
    process.cwd(),
    "storage",
    "diskatan"
  );

  await mkdir(outputDirectory, { recursive: true });

  const timestamp = result.fetchedAt.replace(/[:.]/g, "-");

  const filename = `diskatan-${timestamp}.json`;
  const outputPath = join(outputDirectory, filename);

  const payload = {
    source_url: result.sourceUrl,
    fetched_at: result.fetchedAt,
    http_status: result.httpStatus,
    datasets: result.rawDatasets
  };

  await writeFile(
    outputPath,
    JSON.stringify(payload, null, 2),
    "utf8"
  );

  console.log("\nExport berhasil!");
  console.log("Lokasi:", outputPath);

  for (const dataset of result.datasets) {
    console.log(
      `${dataset.name}: ${dataset.recordCount} record`
    );
  }
}

main().catch((error: unknown) => {
  console.error("Export gagal:");

  console.error(
    error instanceof Error ? error.message : error
  );

  process.exitCode = 1;
});
