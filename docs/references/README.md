# Data referensi

Berkas di sini adalah contoh data dari pihak luar, bukan kontrak antar modul.

- `bmkg-prakiraan-kuningan.json`: contoh respons API prakiraan cuaca BMKG untuk `adm4 = 32.08.09.1002` (Kuningan). Data per 3 jam (`datetime` dalam UTC, `local_datetime` WIB).

Pemetaan ke kontrak (dikerjakan backend):

| BMKG | Kontrak |
|---|---|
| `t` | `suhu_celcius` |
| `hu` | `kelembapan_persen` |
| `tp` | `curah_hujan_mm` |
| `weather_desc` | `kondisi` |
| `local_datetime` | dasar pengelompokan harian (`tanggal`) |

Cek dokumentasi resmi BMKG untuk batas pemakaian dan kewajiban atribusi sebelum dipakai di produksi atau demo.
