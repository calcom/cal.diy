🌐 **Baca dalam bahasa lain:** [English](README.md)

> [!WARNING]  
> Gunakan dengan risiko Anda sendiri. Cal.diy adalah edisi komunitas open source dari Cal.com dan ditujukan bagi pengguna yang ingin men-self-host instance Cal.diy mereka sendiri. Sangat disarankan untuk penggunaan pribadi, non-produksi. Teliti semua langkah instalasi dan konfigurasi dengan saksama. Self-hosting membutuhkan pengetahuan lanjutan tentang administrasi server, manajemen database, dan pengamanan data sensitif. Lanjutkan hanya jika Anda nyaman dengan tanggung jawab ini.

> [!TIP]
> Untuk infrastruktur penjadwalan komersial dan siap-enterprise, gunakan Cal.com, bukan Cal.diy; di-host oleh kami atau dapatkan undangan akses enterprise on-prem di sini: <a href="https://cal.com/sales">https://cal.com/sales</a>

<!-- PROJECT LOGO -->
<p align="center">
  <a href="https://github.com/calcom/cal.diy">
   <img src="https://user-images.githubusercontent.com/8019099/210054112-5955e812-a76e-4160-9ddd-58f2c72f1cce.png" alt="Logo">
  </a>

  <h3 align="center">Cal.diy</h3>

  <p align="center">
    Platform penjadwalan open-source yang digerakkan oleh komunitas.
    <br />
    <a href="https://github.com/calcom/cal.diy"><strong>GitHub</strong></a>
    <br />
    <a href="https://github.com/calcom/cal.diy/issues">Issues</a>
    &middot;
    <a href="./CONTRIBUTING.md">Kontribusi</a>
  </p>
</p>

<p align="center">
   <a href="https://github.com/calcom/cal.diy/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-purple" alt="License"></a>
   <a href="https://github.com/calcom/cal.diy/stargazers"><img src="https://img.shields.io/github/stars/calcom/cal.diy" alt="Github Stars"></a>
   <a href="https://github.com/calcom/cal.diy/pulse"><img src="https://img.shields.io/github/commit-activity/m/calcom/cal.diy" alt="Commits-per-month"></a>
   <a href="https://hub.docker.com/r/calcom/cal.diy"><img src="https://img.shields.io/docker/pulls/calcom/cal.diy" alt="Docker Pulls"></a>
   <a href="https://github.com/calcom/cal.diy/issues?q=is:issue+is:open+label:%22%F0%9F%99%8B%F0%9F%8F%BB%E2%80%8D%E2%99%82%EF%B8%8Fhelp+wanted%22"><img src="https://img.shields.io/badge/Help%20Wanted-Contribute-blue"></a>
   <a href="https://contributor-covenant.org/version/1/4/code-of-conduct/"><img src="https://img.shields.io/badge/Contributor%20Covenant-1.4-purple" /></a>
</p>

<!-- ABOUT THE PROJECT -->

## Tentang Cal.diy

<img width="100%" alt="booking-screen" src="https://github.com/calcom/cal.diy/assets/8019099/407e727e-ff19-4ca4-bcae-049dca05cf02">

**Cal.diy** adalah platform penjadwalan open-source yang digerakkan oleh komunitas — fork dari [Cal.com](https://cal.com) dengan semua kode enterprise/komersial dihapus.

Cal.diy **100% berlisensi MIT** tanpa fitur "Enterprise Edition" proprietary. Dirancang untuk individu dan self-hoster yang ingin kendali penuh atas infrastruktur penjadwalan mereka tanpa dependensi komersial apa pun.

### Apa yang berbeda dari Cal.com?

- **Tanpa fitur enterprise** — Teams, Organizations, Insights, Workflows, SSO/SAML, dan fitur lain yang khusus EE telah dihapus
- **Tidak perlu license key** — Semuanya berfungsi langsung, tanpa akun Cal.com atau license
- **100% open source** — Seluruh codebase berlisensi MIT, tanpa pemisahan "Open Core"
- **Dipelihara komunitas** — Kontribusi disambut dan masuk langsung ke proyek ini (lihat [CONTRIBUTING.md](./CONTRIBUTING.md))

> **Catatan:** Cal.diy adalah proyek self-hosted. Tidak ada versi hosted/managed. Anda menjalankannya di infrastruktur Anda sendiri.

### Dibangun Dengan

- [Next.js](https://nextjs.org/)
- [tRPC](https://trpc.io/)
- [React.js](https://reactjs.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Prisma.io](https://prisma.io/)
- [Daily.co](https://daily.co/)

<!-- GETTING STARTED -->

## Memulai

Untuk menjalankan salinan lokal, ikuti langkah-langkah sederhana berikut.

### Prasyarat

Berikut yang perlu Anda miliki untuk menjalankan Cal.diy.

- Node.js (Versi: >=18.x)
- PostgreSQL (Versi: >=13.x)
- Yarn _(disarankan)_

> Jika Anda ingin mengaktifkan integrasi yang tersedia, Anda mungkin perlu memperoleh kredensial tambahan untuk masing-masing. Lebih lanjut dapat dilihat di bawah pada [bagian integrasi](#integrasi).

## Pengembangan

### Penyiapan

1. Clone repo (atau fork https://github.com/calcom/cal.diy/fork)

   ```sh
   git clone https://github.com/calcom/cal.diy.git
   ```

   > Jika Anda berada di Windows, jalankan perintah berikut di Git Bash dengan hak akses admin:
   > `git clone -c core.symlinks=true https://github.com/calcom/cal.diy.git`

2. Masuk ke folder proyek

   ```sh
   cd cal.diy
   ```

3. Pasang paket dengan yarn

   ```sh
   yarn
   ```

4. Siapkan berkas `.env` Anda

   - Duplikat `.env.example` menjadi `.env`
   - Gunakan `openssl rand -base64 32` untuk membuat key dan tambahkan di bawah `NEXTAUTH_SECRET` dalam berkas `.env`.
   - Gunakan `openssl rand -base64 24` untuk membuat key dan tambahkan di bawah `CALENDSO_ENCRYPTION_KEY` dalam berkas `.env`.

 > **Pengguna Windows:** Ganti symlink `packages/prisma/.env` dengan salinan asli untuk menghindari error Prisma (`unexpected character / in variable name`):
 >
 > ```sh
 > # Git Bash / WSL
 > rm packages/prisma/.env && cp .env packages/prisma/.env
 > ```

5. Siapkan Node
   Jika versi Node Anda tidak memenuhi persyaratan proyek sebagaimana ditentukan oleh dokumentasi, "nvm" (Node Version Manager) memungkinkan penggunaan Node pada versi yang dibutuhkan proyek:

   ```sh
   nvm use
   ```

   Anda mungkin perlu memasang versi spesifik terlebih dahulu, baru kemudian menggunakannya:

   ```sh
   nvm install && nvm use
   ```

   Anda dapat memasang nvm dari [sini](https://github.com/nvm-sh/nvm).

#### Mulai cepat dengan `yarn dx`

> - **Membutuhkan Docker dan Docker Compose yang terpasang**
> - Akan menjalankan instance Postgres lokal dengan beberapa pengguna uji — kredensialnya akan dicatat di konsol

```sh
yarn dx
```

**Kredensial default yang dibuat:**

| Email | Password | Peran |
|-------|----------|------|
| `free@example.com` | `free` | Pengguna Free |
| `pro@example.com` | `pro` | Pengguna Pro |
| `trial@example.com` | `trial` | Pengguna Trial |
| `admin@example.com` | `ADMINadmin2022!` | Pengguna Admin |
| `onboarding@example.com` | `onboarding` | Onboarding belum selesai |

Anda dapat menggunakan salah satu kredensial ini untuk masuk di [http://localhost:3000](http://localhost:3000)

> **Tip**: Untuk melihat daftar lengkap pengguna seed dan detailnya, jalankan `yarn db-studio` dan kunjungi [http://localhost:5555](http://localhost:5555)

#### Tips Pengembangan

1. Tambahkan `export NODE_OPTIONS="--max-old-space-size=16384"` ke skrip shell Anda untuk menaikkan batas memori proses node. Sebagai alternatif, Anda bisa menjalankannya di terminal sebelum menjalankan aplikasi. Ganti 16384 dengan jumlah RAM yang ingin Anda alokasikan untuk proses node.

2. Tambahkan `NEXT_PUBLIC_LOGGER_LEVEL={level}` ke berkas .env Anda untuk mengontrol verbosity logging untuk semua kueri dan mutasi tRPC.\
   Di mana {level} bisa salah satu dari berikut:

   `0` untuk silly \
   `1` untuk trace \
   `2` untuk debug \
   `3` untuk info \
   `4` untuk warn \
   `5` untuk error \
   `6` untuk fatal

   Ketika Anda menetapkan `NEXT_PUBLIC_LOGGER_LEVEL={level}` dalam berkas .env, logging diaktifkan pada level tersebut dan yang lebih tinggi. Berikut cara kerjanya:

   Logger akan menyertakan semua log pada level yang ditentukan atau lebih tinggi. Misalnya: \

   - Jika Anda menetapkan `NEXT_PUBLIC_LOGGER_LEVEL=2`, logging dimulai dari level 2 (debug) ke atas, artinya level 2 (debug), 3 (info), 4 (warn), 5 (error), dan 6 (fatal) akan dicatat. \
   - Jika Anda menetapkan `NEXT_PUBLIC_LOGGER_LEVEL=3`, logging dimulai dari level 3 (info) ke atas, artinya level 3 (info), 4 (warn), 5 (error), dan 6 (fatal) akan dicatat, tetapi level 2 (debug) dan level 1 (trace) diabaikan. \

```sh
echo 'NEXT_PUBLIC_LOGGER_LEVEL=3' >> .env
```

untuk menetapkan level Logger pada info, misalnya.

#### Penyiapan Gitpod

1. Klik tombol di bawah untuk membuka proyek ini di Gitpod.

2. Ini akan membuka workspace yang terkonfigurasi penuh di browser Anda dengan semua dependensi yang diperlukan sudah terpasang.

[![Open in Gitpod](https://gitpod.io/button/open-in-gitpod.svg)](https://gitpod.io/#https://github.com/calcom/cal.diy)

#### Penyiapan manual

1. Konfigurasikan variabel lingkungan di berkas `.env`. Ganti `<user>`, `<pass>`, `<db-host>`, dan `<db-port>` dengan nilai yang sesuai

   ```
   DATABASE_URL='postgresql://<user>:<pass>@<db-host>:<db-port>'
   ```

   <details>
   <summary>Jika Anda tidak tahu cara mengonfigurasi DATABASE_URL, ikuti langkah-langkah berikut untuk membuat DB lokal dengan cepat</summary>

   1. [Unduh](https://www.postgresql.org/download/) dan pasang PostgreSQL secara lokal (jika Anda belum memilikinya).

   2. Buat DB lokal Anda sendiri dengan menjalankan `createDB <DB name>`

   3. Buka shell psql Anda dengan DB yang Anda buat: `psql -h localhost -U postgres -d <DB name>`

   4. Di dalam shell psql jalankan `\conninfo`. Anda akan memperoleh info berikut.
      ![image](https://user-images.githubusercontent.com/39329182/236612291-51d87f69-6dc1-4a23-bf4d-1ca1754e0a35.png)

   5. Sekarang ekstrak semua info dan tambahkan ke DATABASE_URL Anda. URL-nya akan terlihat seperti ini
      `postgresql://postgres:postgres@localhost:5432/Your-DB-Name`. Port-nya dapat dikonfigurasi dan tidak harus 5432.

   </details>

   Jika Anda tidak ingin membuat DB lokal. Anda juga bisa mempertimbangkan layanan seperti railway.app, Northflank, atau render.

   - [Siapkan DB postgres dengan railway.app](https://docs.railway.app/guides/postgresql)
   - [Siapkan DB postgres dengan Northflank](https://northflank.com/guides/deploy-postgres-database-on-northflank)
   - [Siapkan DB postgres dengan render](https://render.com/docs/databases)

2. Salin dan tempel `DATABASE_URL` Anda dari `.env` ke `.env.appStore`.

3. Siapkan database menggunakan skema Prisma (terdapat di `packages/prisma/schema.prisma`)

   Di lingkungan pengembangan, jalankan:

   ```sh
   yarn workspace @calcom/prisma db-migrate
   ```

   Di lingkungan produksi, jalankan:

   ```sh
   yarn workspace @calcom/prisma db-deploy
   ```

  **Catatan untuk pengguna Windows/PowerShell:** Jika skrip deployment database gagal dengan error `Environment variable not found: DATABASE_DIRECT_URL`, Turbo mungkin gagal menyuntikkan variabel `.env` root. Anda bisa mengatasinya dengan menjalankan perintah langsung dari direktori paket prisma di PowerShell:

```powershell
cd packages/prisma
$env:DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/postgres"; $env:DATABASE_DIRECT_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/postgres"
npx prisma db push
cd ../..
```

4. Jalankan [mailhog](https://github.com/mailhog/MailHog) untuk melihat email yang terkirim selama pengembangan

   > **_CATATAN:_** Diperlukan ketika `E2E_TEST_MAILHOG_ENABLED` bernilai "1"

   ```sh
   docker pull mailhog/mailhog
   docker run -d -p 8025:8025 -p 1025:1025 mailhog/mailhog
   ```

5. Jalankan (dalam mode pengembangan)

   ```sh
   yarn dev
   ```

#### Menyiapkan pengguna pertama Anda

##### Pendekatan 1

1. Buka [Prisma Studio](https://prisma.io/studio) untuk melihat atau memodifikasi isi database:

   ```sh
   yarn db-studio
   ```

1. Klik model `User` untuk menambahkan rekaman pengguna baru.
1. Isi kolom `email`, `username`, `password`, dan set `metadata` ke kosong `{}` (ingat untuk mengenkripsi password Anda dengan [BCrypt](https://bcrypt-generator.com/)) lalu klik `Save 1 Record` untuk membuat pengguna pertama Anda.
   > Pengguna baru secara default ditetapkan pada paket `TRIAL`. Anda mungkin ingin menyesuaikan perilaku ini sesuai kebutuhan di berkas `packages/prisma/schema.prisma`.
1. Buka browser ke [http://localhost:3000](http://localhost:3000) dan masuk dengan pengguna pertama yang baru saja Anda buat.

##### Pendekatan 2

Lakukan seed pada DB lokal dengan menjalankan

```sh
cd packages/prisma
yarn db-seed
```

Perintah di atas akan mengisi DB lokal dengan pengguna dummy.

### Pengujian E2E

Pastikan menetapkan variabel lingkungan `NEXTAUTH_URL` ke nilai yang benar. Jika Anda menjalankan secara lokal, sebagaimana disebutkan dalam dokumentasi `.env.example`, nilainya seharusnya `http://localhost:3000`.

```sh
# In a terminal just run:
yarn test-e2e

# To open the last HTML report run:
yarn playwright show-report test-results/reports/playwright-html-report
```

#### Memecahkan masalah

##### Browser pengujian E2E belum terpasang

Jalankan `npx playwright install` untuk mengunduh browser pengujian dan menyelesaikan error berikut saat menjalankan `yarn test-e2e`:

```
Executable doesn't exist at /Users/alice/Library/Caches/ms-playwright/chromium-1048/chrome-mac/Chromium.app/Contents/MacOS/Chromium
```

### Peningkatan dari versi sebelumnya

1. Pull versi saat ini:

   ```sh
   git pull
   ```

1. Periksa apakah dependensi ditambahkan/diperbarui/dihapus

   ```sh
   yarn
   ```

1. Terapkan migrasi database dengan menjalankan <b>salah satu</b> perintah berikut:

   Di lingkungan pengembangan, jalankan:

   ```sh
   yarn workspace @calcom/prisma db-migrate
   ```

   (Dalam beberapa kasus, ini bisa mengosongkan database pengembangan Anda)

   Di lingkungan produksi, jalankan:

   ```sh
   yarn workspace @calcom/prisma db-deploy
   ```

1. Periksa perubahan variabel `.env`

   ```sh
   yarn predev
   ```

1. Jalankan server. Di lingkungan pengembangan, cukup:

   ```sh
   yarn dev
   ```

   Untuk build produksi, jalankan misalnya:

   ```sh
   yarn build
   yarn start
   ```

1. Nikmati versi baru.

<!-- DEPLOYMENT -->

## Deployment

### Docker

Image Docker dapat ditemukan di DockerHub di [https://hub.docker.com/r/calcom/cal.diy](https://hub.docker.com/r/calcom/cal.diy).

**Catatan untuk Pengguna ARM**: Gunakan akhiran {version}-arm untuk menarik image. Contoh: `docker pull calcom/cal.diy:v5.6.19-arm`.

#### Persyaratan

Pastikan `docker` & `docker compose` terpasang di server / sistem. Keduanya terpasang oleh kebanyakan utilitas docker, termasuk Docker Desktop dan Rancher Desktop.

Catatan: `docker compose` tanpa tanda hubung kini merupakan metode utama penggunaan docker-compose, menurut dokumentasi Docker.

#### Menjalankan Cal.diy dengan Docker Compose

1. Clone repositori

   ```bash
   git clone --recursive https://github.com/calcom/cal.diy.git
   ```

2. Masuk ke direktori

   ```bash
   cd cal.diy
   ```

3. Siapkan konfigurasi Anda: Ganti nama `.env.example` menjadi `.env` lalu perbarui `.env`

   ```bash
   cp .env.example .env
   ```

   Kebanyakan konfigurasi bisa dibiarkan apa adanya, tetapi untuk opsi konfigurasi lihat [Variabel Waktu-Jalan Penting](#variabel-waktu-jalan-penting) di bawah.

   **Key Rahasia yang Wajib**

   Sebelum memulai, Anda harus membuat nilai aman untuk `NEXTAUTH_SECRET` dan `CALENDSO_ENCRYPTION_KEY`. Menggunakan placeholder default `secret` di produksi adalah risiko keamanan.

   Buat `NEXTAUTH_SECRET` (kunci enkripsi cookie):

   ```bash
   openssl rand -base64 32
   ```

   Buat `CALENDSO_ENCRYPTION_KEY` (harus 32 byte untuk AES256):

   ```bash
   openssl rand -base64 24
   ```

   Perbarui berkas `.env` Anda dengan nilai-nilai ini:

   ```env
   NEXTAUTH_SECRET=<your_generated_secret>
   CALENDSO_ENCRYPTION_KEY=<your_generated_key>
   ```

   **Push Notification (Key VAPID)**
   Jika Anda melihat error seperti:

   ```
   Error: No key set vapidDetails.publicKey
   ```

   Ini berarti variabel lingkungan Anda untuk Web Push tidak ada.
   Anda harus membuat dan menetapkan `NEXT_PUBLIC_VAPID_PUBLIC_KEY` dan `VAPID_PRIVATE_KEY`.

   Buat dengan:

   ```bash
   npx web-push generate-vapid-keys
   ```

   Lalu perbarui berkas `.env` Anda:

   ```env
   NEXT_PUBLIC_VAPID_PUBLIC_KEY=your_public_key_here
   VAPID_PRIVATE_KEY=your_private_key_here
   ```

   Jangan **commit** key asli ke `.env.example` — hanya placeholder.

   Perbarui nilai yang sesuai di berkas .env Anda, lalu lanjutkan.

4. (opsional) Pre-Pull image dengan menjalankan perintah berikut:

   ```bash
   docker compose pull
   ```

5. Mulai Cal.diy via docker compose

   Untuk menjalankan stack lengkap, yang mencakup database Postgres lokal, web app Cal.diy, dan Prisma Studio:

   ```bash
   docker compose up -d
   ```

   Untuk menjalankan web app Cal.diy dan Prisma Studio terhadap database remote, pastikan DATABASE_URL dikonfigurasi untuk database yang tersedia dan jalankan:

   ```bash
   docker compose up -d calcom studio
   ```

   Untuk menjalankan hanya web app Cal.diy, pastikan DATABASE_URL dikonfigurasi untuk database yang tersedia dan jalankan:

   ```bash
   docker compose up -d calcom
   ```

   **Catatan: untuk menjalankan dalam mode attached guna debugging, hapus `-d` dari perintah run yang Anda inginkan.**

6. Buka browser ke [http://localhost:3000](http://localhost:3000), atau NEXT_PUBLIC_WEBAPP_URL yang Anda tentukan. Pertama kali Anda menjalankan Cal.diy, wizard penyiapan akan menginisialisasi. Tentukan pengguna pertama Anda, dan siap!

   **Catatan untuk penyiapan pertama kali (Integrasi Kalender)**: Selama wizard penyiapan, Anda mungkin menjumpai langkah "Connect your Calendar" yang tampak wajib. Jika Anda tidak ingin menghubungkan kalender untuk saat ini, Anda bisa melewati langkah ini dengan langsung membuka dashboard di `<NEXT_PUBLIC_WEBAPP_URL>/event-types`. Integrasi kalender bisa ditambahkan nanti dari halaman Settings > Integrations.

#### Memperbarui Cal.diy

1. Hentikan stack Cal.diy

   ```bash
   docker compose down
   ```

2. Pull perubahan terbaru

   ```bash
   docker compose pull
   ```

3. Perbarui variabel env sesuai kebutuhan.
4. Mulai ulang stack Cal.diy

   ```bash
   docker compose up -d
   ```

#### Membangun dari sumber dengan Docker

1. Clone repositori

   ```bash
   git clone https://github.com/calcom/cal.diy.git
   ```

2. Masuk ke direktori

   ```bash
   cd cal.diy
   ```

3. Ganti nama `.env.example` menjadi `.env` lalu perbarui `.env`

   Untuk opsi konfigurasi lihat [Variabel Waktu-Bangun](#variabel-waktu-bangun) di bawah. Perbarui nilai yang sesuai di berkas .env Anda, lalu lanjutkan.

4. Bangun image docker Cal.diy:

   Catatan: Karena persyaratan konfigurasi aplikasi, database yang tersedia saat ini diperlukan selama proses build.

   a) Jika hosting di tempat lain, konfigurasikan `DATABASE_URL` di berkas .env, dan lewati langkah berikutnya

   b) Jika database lokal atau sementara diperlukan, jalankan database lokal via docker compose.

   ```bash
   docker compose up -d database
   ```

5. Bangun Cal.diy via docker compose (DOCKER_BUILDKIT=0 harus disediakan agar network bridge dapat digunakan saat build. Persyaratan ini akan dihapus di masa depan)

   ```bash
   DOCKER_BUILDKIT=0 docker compose build calcom
   ```

6. Mulai Cal.diy via docker compose

   Untuk menjalankan stack lengkap, yang mencakup database Postgres lokal, web app Cal.diy, dan Prisma Studio:

   ```bash
   docker compose up -d
   ```

   Untuk menjalankan web app Cal.diy dan Prisma Studio terhadap database remote, pastikan DATABASE_URL dikonfigurasi untuk database yang tersedia dan jalankan:

   ```bash
   docker compose up -d calcom studio
   ```

   Untuk menjalankan hanya web app Cal.diy, pastikan DATABASE_URL dikonfigurasi untuk database yang tersedia dan jalankan:

   ```bash
   docker compose up -d calcom
   ```

   **Catatan: untuk menjalankan dalam mode attached guna debugging, hapus `-d` dari perintah run yang Anda inginkan.**

7. Buka browser ke [http://localhost:3000](http://localhost:3000), atau NEXT_PUBLIC_WEBAPP_URL yang Anda tentukan. Pertama kali Anda menjalankan Cal.diy, wizard penyiapan akan menginisialisasi. Tentukan pengguna pertama Anda, dan siap!

#### Konfigurasi

##### Variabel Waktu-Jalan Penting

Variabel ini juga harus disediakan saat runtime

| Variabel | Deskripsi | Wajib | Default |
| --- | --- | --- | --- |
| DATABASE_URL | URL database dengan kredensial — jika menggunakan connection pooler, pengaturan ini harus menunjuk ke sana | wajib | `postgresql://unicorn_user:magical_password@database:5432/calendso` |
| NEXT_PUBLIC_WEBAPP_URL | URL dasar situs. CATATAN: jika nilai ini berbeda dari nilai yang digunakan saat build-time, akan ada sedikit jeda saat container start (untuk memperbarui berkas yang dibuild secara statis). | opsional | `http://localhost:3000` |
| NEXTAUTH_URL | Lokasi server auth. Secara default, ini adalah instance docker Cal.diy itu sendiri. | opsional | `{NEXT_PUBLIC_WEBAPP_URL}/api/auth` |
| NEXTAUTH_SECRET | Kunci enkripsi cookie. Harus sama dengan variabel build. Buat dengan: `openssl rand -base64 32` | wajib | `secret` |
| CALENDSO_ENCRYPTION_KEY | Kunci enkripsi autentikasi (32 byte untuk AES256). Harus sama dengan variabel build. Buat dengan: `openssl rand -base64 24` | wajib | `secret` |

##### Variabel Waktu-Bangun

Jika Anda membangun image sendiri, variabel-variabel ini harus disediakan saat docker build, dan dapat disediakan dengan memperbarui berkas .env. Saat ini, jika Anda memerlukan perubahan pada variabel-variabel ini, Anda harus mengikuti instruksi untuk build dan publish image Anda sendiri.

| Variabel | Deskripsi | Wajib | Default |
| --- | --- | --- | --- |
| DATABASE_URL | URL database dengan kredensial — jika menggunakan connection pooler, pengaturan ini harus menunjuk ke sana | wajib | `postgresql://unicorn_user:magical_password@database:5432/calendso` |
| MAX_OLD_SPACE_SIZE | Dibutuhkan untuk opsi build Nodejs/NPM | wajib | 4096 |
| NEXTAUTH_SECRET | Kunci enkripsi cookie | wajib | `secret` |
| CALENDSO_ENCRYPTION_KEY | Kunci enkripsi autentikasi | wajib | `secret` |
| NEXT_PUBLIC_WEBAPP_URL | URL dasar yang disuntikkan ke berkas statis | opsional | `http://localhost:3000` |
| NEXT_PUBLIC_WEBSITE_TERMS_URL | URL khusus untuk situs syarat dan ketentuan | opsional | |
| NEXT_PUBLIC_WEBSITE_PRIVACY_POLICY_URL | URL khusus untuk situs kebijakan privasi | opsional | |
| CALCOM_TELEMETRY_DISABLED | Membiarkan Cal.diy mengumpulkan data penggunaan anonim (set ke `1` untuk menonaktifkan) | opsional | |

#### Pemecahan Masalah

##### Terminasi SSL Edge

Jika berjalan di belakang load balancer yang menangani sertifikat SSL, Anda perlu menambahkan variabel lingkungan `NODE_TLS_REJECT_UNAUTHORIZED=0` untuk mencegah request ditolak. Lakukan ini hanya jika Anda tahu apa yang Anda lakukan dan mempercayai layanan/load-balancer yang mengarahkan traffic ke layanan Anda.

##### Failed to commit changes: Invalid 'prisma.user.create()'

Versi tertentu mungkin mengalami kesulitan membuat pengguna jika kolom `metadata` kosong. Menggunakan objek json kosong `{}` sebagai nilai kolom harus menyelesaikan masalah ini. Selain itu, kolom `id` akan autoincrement, jadi Anda juga bisa mencoba membiarkan nilai `id` tetap kosong.

##### CLIENT_FETCH_ERROR

Jika Anda mengalami error ini, mungkin karena cara default Auth callback di server menggunakan WEBAPP_URL sebagai base url. Container tidak selalu memiliki akses ke DNS yang sama dengan mesin lokal Anda, sehingga perlu dikonfigurasi agar resolve ke dirinya sendiri. Anda mungkin bisa memperbaiki ini dengan mengonfigurasi `NEXTAUTH_URL=http://localhost:3000/api/auth`, untuk membantu backend loop-back ke dirinya sendiri.

```
docker-calcom-1  | @calcom/web:start: [next-auth][error][CLIENT_FETCH_ERROR]
docker-calcom-1  | @calcom/web:start: https://next-auth.js.org/errors#client_fetch_error request to http://testing.localhost:3000/api/auth/session failed, reason: getaddrinfo ENOTFOUND testing.localhost {
docker-calcom-1  | @calcom/web:start:   error: {
docker-calcom-1  | @calcom/web:start:     message: 'request to http://testing.localhost:3000/api/auth/session failed, reason: getaddrinfo ENOTFOUND testing.localhost',
docker-calcom-1  | @calcom/web:start:     stack: 'FetchError: request to http://testing.localhost:3000/api/auth/session failed, reason: getaddrinfo ENOTFOUND testing.localhost\n' +
docker-calcom-1  | @calcom/web:start:       '    at ClientRequest.<anonymous> (/calcom/node_modules/next/dist/compiled/node-fetch/index.js:1:65756)\n' +
docker-calcom-1  | @calcom/web:start:       '    at ClientRequest.emit (node:events:513:28)\n' +
docker-calcom-1  | @calcom/web:start:       '    at ClientRequest.emit (node:domain:489:12)\n' +
docker-calcom-1  | @calcom/web:start:       '    at Socket.socketErrorListener (node:_http_client:494:9)\n' +
docker-calcom-1  | @calcom/web:start:       '    at Socket.emit (node:events:513:28)\n' +
docker-calcom-1  | @calcom/web:start:       '    at Socket.emit (node:domain:489:12)\n' +
docker-calcom-1  | @calcom/web:start:       '    at emitErrorNT (node:internal/streams/destroy:157:8)\n' +
docker-calcom-1  | @calcom/web:start:       '    at emitErrorCloseNT (node:internal/streams/destroy:122:3)\n' +
docker-calcom-1  | @calcom/web:start:       '    at processTicksAndRejections (node:internal/process/task_queues:83:21)',
docker-calcom-1  | @calcom/web:start:     name: 'FetchError'
docker-calcom-1  | @calcom/web:start:   },
docker-calcom-1  | @calcom/web:start:   url: 'http://testing.localhost:3000/api/auth/session',
docker-calcom-1  | @calcom/web:start:   message: 'request to http://testing.localhost:3000/api/auth/session failed, reason: getaddrinfo ENOTFOUND testing.localhost'
docker-calcom-1  | @calcom/web:start: }
```

### Railway

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/new/template/cal)

Anda dapat men-deploy Cal.diy di [Railway](https://railway.app). Tim di Railway juga memiliki [posting blog rinci](https://blog.railway.app/p/calendso) tentang deploy di platform mereka.

### Northflank

[![Deploy on Northflank](https://assets.northflank.com/deploy_to_northflank_smm_36700fb050.svg)](https://northflank.com/stacks/deploy-calcom)

Anda dapat men-deploy Cal.diy di [Northflank](https://northflank.com). Tim di Northflank juga memiliki [posting blog rinci](https://northflank.com/guides/deploy-calcom-with-northflank) tentang deploy di platform mereka.

### Vercel

Saat ini Vercel Pro Plan diperlukan untuk dapat men-deploy aplikasi ini dengan Vercel, karena keterbatasan jumlah serverless function pada paket gratis.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fcalcom%2Fcal.diy&env=DATABASE_URL,NEXT_PUBLIC_WEBAPP_URL,NEXTAUTH_URL,NEXTAUTH_SECRET,CRON_API_KEY,CALENDSO_ENCRYPTION_KEY&envDescription=See%20all%20available%20env%20vars&envLink=https%3A%2F%2Fgithub.com%2Fcalcom%2Fcal.diy%2Fblob%2Fmain%2F.env.example&project-name=cal&repo-name=cal.diy&build-command=cd%20../..%20%26%26%20yarn%20build&root-directory=apps%2Fweb%2F)

### Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/calcom/docker)

### Elestio

[![Deploy on Elestio](https://elest.io/images/logos/deploy-to-elestio-btn.png)](https://elest.io/open-source/cal.com)

<!-- LICENSE -->

## Lisensi

Cal.diy sepenuhnya open source, berlisensi [MIT License](https://opensource.org/license/mit).

Berbeda dengan model "Open Core" Cal.com, Cal.diy **tidak memiliki kode komersial/enterprise**. Seluruh codebase tersedia di bawah lisensi open-source yang sama.

## Mengaktifkan Content Security Policy

- Tetapkan variabel env CSP_POLICY="non-strict", yang mengaktifkan [Strict CSP](https://web.dev/strict-csp/) kecuali `unsafe-inline` di `style-src`. Jika Anda memiliki perubahan khusus di instance Anda, Anda mungkin perlu memodifikasi kode Anda agar CSP-compatible. Saat ini, strict CSP diaktifkan hanya pada halaman login. Di halaman SSR lain, diaktifkan dalam mode report-only untuk mendeteksi potensi masalah. Belum didukung pada halaman SSG.

## Integrasi

### Memperoleh Kredensial Google API

1. Buka [Google API Console](https://console.cloud.google.com/apis/dashboard). Jika Anda tidak punya proyek dalam langganan Google Cloud, Anda perlu membuatnya sebelum melanjutkan. Di panel Dashboard, pilih Enable APIS and Services.
2. Di kotak pencarian, ketik calendar dan pilih hasil pencarian Google Calendar API.
3. Aktifkan API yang dipilih.
4. Selanjutnya, buka [OAuth consent screen](https://console.cloud.google.com/apis/credentials/consent) dari panel samping. Pilih tipe aplikasi (Internal atau External) dan masukkan detail dasar aplikasi di halaman pertama.
5. Di halaman kedua pada Scopes, pilih Add or Remove Scopes. Cari Calendar.event dan pilih scope dengan nilai scope `.../auth/calendar.events`, `.../auth/calendar.readonly` lalu pilih Update.
6. Di halaman ketiga (Test Users), tambahkan akun Google yang akan Anda gunakan. Pastikan detailnya benar di halaman terakhir wizard dan consent screen Anda akan terkonfigurasi.
7. Sekarang pilih [Credentials](https://console.cloud.google.com/apis/credentials) dari panel samping lalu pilih Create Credentials. Pilih opsi OAuth Client ID.
8. Pilih Web Application sebagai Application Type.
9. Di bawah Authorized redirect URI's, pilih Add URI lalu tambahkan URI `<Cal.diy URL>/api/integrations/googlecalendar/callback` dan `<Cal.diy URL>/api/auth/callback/google` dengan mengganti Cal.diy URL dengan URI tempat aplikasi Anda berjalan.
10. Key akan dibuat dan Anda akan diarahkan kembali ke halaman Credentials. Pilih client ID yang baru dibuat di bawah OAuth 2.0 Client IDs.
11. Pilih Download JSON. Salin isi berkas ini dan tempel seluruh string JSON di berkas `.env` sebagai nilai untuk key `GOOGLE_API_CREDENTIALS`.

#### _Menambahkan Google Calendar ke Cal.diy App Store_

Setelah menambahkan kredensial Google, Anda sekarang bisa menambahkan aplikasi Google Calendar ke App Store.
Anda bisa mengisi ulang App Store dengan menjalankan

```
cd packages/prisma
yarn seed-app-store
```

Anda perlu menyelesaikan beberapa langkah lagi untuk mengaktifkan Google Calendar App.
Pastikan Anda menyelesaikan bagian "Memperoleh Kredensial Google API". Setelah itu lakukan yang berikut

1. Tambahkan redirect URL ekstra `<Cal.diy URL>/api/auth/callback/google`
1. Di bawah 'OAuth consent screen', klik "PUBLISH APP"

### Memperoleh Client ID dan Secret Microsoft Graph

1. Buka [Azure App Registration](https://portal.azure.com/#blade/Microsoft_AAD_IAM/ActiveDirectoryMenuBlade/RegisteredApps) dan pilih New registration
2. Beri nama aplikasi Anda
3. Set **Who can use this application or access this API?** ke **Accounts in any organizational directory (Any Azure AD directory - Multitenant)**
4. Set redirect URI **Web** ke `<Cal.diy URL>/api/integrations/office365calendar/callback` dengan mengganti Cal.diy URL dengan URI tempat aplikasi Anda berjalan.
5. Gunakan **Application (client) ID** sebagai nilai atribut **MS_GRAPH_CLIENT_ID** di .env
6. Klik **Certificates & secrets** buat client secret baru dan gunakan nilainya sebagai atribut **MS_GRAPH_CLIENT_SECRET**

### Memperoleh Client ID dan Secret Zoom

1. Buka [Zoom Marketplace](https://marketplace.zoom.us/) dan masuk dengan akun Zoom Anda.
2. Di kanan atas, klik "Develop" => "Build App".
3. Pilih "General App", klik "Create".
4. Beri nama App Anda.
5. Pilih "User-managed app" untuk "Select how the app is managed".
6. Nonaktifkan opsi untuk mem-publish app di Zoom App Marketplace, jika diminta.
7. Sekarang salin Client ID dan Client Secret ke berkas `.env` Anda ke kolom `ZOOM_CLIENT_ID` dan `ZOOM_CLIENT_SECRET`.
8. Set "OAuth Redirect URL" di bawah "OAuth Information" sebagai `<Cal.diy URL>/api/integrations/zoomvideo/callback` dengan mengganti Cal.diy URL dengan URI tempat aplikasi Anda berjalan.
9. Juga tambahkan redirect URL di atas sebagai allow list URL dan aktifkan "Subdomain check". Pastikan tertulis "saved" di bawah formulir.
10. Anda tidak perlu memberikan informasi dasar tentang app Anda. Sebagai gantinya klik "Scopes" lalu "+ Add Scopes". Di sebelah kiri,
    1. klik kategori "Meeting" dan centang scope `meeting:write:meeting`.
    2. klik kategori "User" dan centang scope `user:read:settings`.
11. Klik "Done".
12. Siap. Sekarang Anda bisa dengan mudah menambahkan integrasi Zoom di pengaturan Cal.diy.

### Memperoleh Kredensial API Daily

1. Buka [Daily.co](https://daily.co/) dan buat akun.
2. Dari dasbor Anda, buka tab [developers](https://dashboard.daily.co/developers).
3. Salin API key Anda.
4. Sekarang tempel API key ke kolom `DAILY_API_KEY` dalam berkas `.env` Anda.
5. Jika Anda memiliki [Daily Scale Plan](https://daily.co/pricing) set variabel `DAILY_SCALE_PLAN` ke `true` untuk menggunakan fitur seperti perekaman video.

### Memperoleh Client ID dan Secret Basecamp

1. Kunjungi [37 Signals Integrations Dashboard](launchpad.37signals.com/integrations) dan masuk.
2. Daftarkan aplikasi baru dengan mengklik tautan Register one now.
3. Isi detail perusahaan Anda.
4. Pilih Basecamp 4 sebagai produk yang akan diintegrasikan.
5. Set Redirect URL untuk OAuth `<Cal.diy URL>/api/integrations/basecamp3/callback` dengan mengganti Cal.diy URL dengan URI tempat aplikasi Anda berjalan.
6. Klik done dan salin Client ID dan secret ke kolom `BASECAMP3_CLIENT_ID` dan `BASECAMP3_CLIENT_SECRET`.
7. Set variabel env `BASECAMP3_CLIENT_SECRET` ke `{your_domain} ({support_email})`.

### Memperoleh Client ID dan Secret HubSpot

1. Buka [HubSpot Developer](https://developer.hubspot.com/) dan masuk ke akun Anda, atau buat yang baru.
2. Dari beranda halaman akun Developer, buka "Manage apps".
3. Klik tombol "Create legacy app" di kanan atas dan pilih public app.
4. Isi informasi apa pun yang Anda inginkan di tab "App info"
5. Buka tab "Auth"
6. Sekarang salin Client ID dan Client Secret ke berkas `.env` Anda ke kolom `HUBSPOT_CLIENT_ID` dan `HUBSPOT_CLIENT_SECRET`.
7. Set Redirect URL untuk OAuth `<Cal.diy URL>/api/integrations/hubspot/callback` dengan mengganti Cal.diy URL dengan URI tempat aplikasi Anda berjalan.
8. Di bagian "Scopes" di bagian bawah halaman, pastikan Anda memilih "Read" dan "Write" untuk scope bernama `crm.objects.contacts` dan `crm.lists`.
9. Klik tombol "Save" di footer bawah.
10. Siap. Sekarang Anda bisa melihat setiap booking di Cal.diy yang dibuat sebagai meeting di HubSpot untuk kontak Anda.

### Memperoleh Client ID dan Secret Webex

[Lihat Readme Webex](./packages/app-store/webex/)

### Memperoleh Client ID dan Secret ZohoCRM

1. Buka [Zoho API Console](https://api-console.zoho.com/) dan masuk ke akun Anda, atau buat yang baru.
2. Dari halaman API console, buka "Applications".
3. Klik tombol "ADD CLIENT" di kanan atas dan pilih "Server-based Applications".
4. Isi informasi apa pun yang Anda inginkan di tab "Client Details"
5. Buka tab "Client Secret".
6. Sekarang salin Client ID dan Client Secret ke berkas `.env` Anda ke kolom `ZOHOCRM_CLIENT_ID` dan `ZOHOCRM_CLIENT_SECRET`.
7. Set Redirect URL untuk OAuth `<Cal.diy URL>/api/integrations/zohocrm/callback` dengan mengganti Cal.diy URL dengan URI tempat aplikasi Anda berjalan.
8. Di bagian "Settings" centang opsi "Multi-DC" jika Anda ingin menggunakan kredensial OAuth yang sama untuk semua data center.
9. Klik tombol "Save"/ "UPDATE" di footer bawah.
10. Siap. Sekarang Anda bisa dengan mudah menambahkan integrasi ZohoCRM di pengaturan Cal.diy.

### Memperoleh Client ID dan Secret Zoho Calendar

[Ikuti langkah-langkah ini](./packages/app-store/zohocalendar/)

### Memperoleh Client ID dan Secret Zoho Bigin

[Ikuti langkah-langkah ini](./packages/app-store/zoho-bigin/)

### Memperoleh Client ID dan Secret Pipedrive

[Ikuti langkah-langkah ini](./packages/app-store/pipedrive-crm/)

### Rate Limiting dengan Unkey

Cal.diy menggunakan [Unkey](https://unkey.com) untuk rate limiting. Ini adalah fitur opsional dan tidak diperlukan untuk self-hosting.

Jika Anda ingin mengaktifkan rate limiting:

1. Daftar untuk membuat akun di [unkey.com](https://unkey.com)
2. Buat Root key dengan izin
   `ratelimit.create_namespace` dan `ratelimit.limit`
3. Salin root key ke berkas `.env` Anda ke kolom `UNKEY_ROOT_KEY`

Catatan: Jika Anda tidak mengonfigurasi Unkey, Cal.diy akan berfungsi normal tanpa rate limiting yang aktif.

## Berkontribusi

Kami menyambut kontribusi! Entah itu memperbaiki typo, meningkatkan dokumentasi, atau membangun fitur baru, bantuan Anda membuat Cal.diy menjadi lebih baik.

> **Penting:** Cal.diy adalah fork komunitas. Kontribusi ke repo ini **tidak** mengalir ke platform produksi Cal.com. Lihat [CONTRIBUTING.md](./CONTRIBUTING.md) untuk detail.

- Lihat [Panduan Berkontribusi](./CONTRIBUTING.md) kami untuk langkah-langkah detail.
- Mohon ikuti standar coding dan konvensi pesan commit kami agar proyek tetap konsisten.

Peningkatan kecil pun berarti — terima kasih sudah membantu kami tumbuh!

### Good First Issues

Kami memiliki daftar [help wanted](https://github.com/calcom/cal.diy/issues?q=is:issue+is:open+label:%22%F0%9F%99%8B%F0%9F%8F%BB%E2%80%8D%E2%99%82%EF%B8%8Fhelp+wanted%22) yang berisi fitur dan bug kecil dengan cakupan yang relatif terbatas. Ini tempat yang bagus untuk memulai, memperoleh pengalaman, dan mengenal proses kontribusi kami.

<!-- CONTRIBUTORS -->

### Kontributor

<a href="https://github.com/calcom/cal.diy/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=calcom/cal.diy" />
</a>

<!-- TRANSLATIONS -->

### Terjemahan

Tidak bisa coding tapi tetap ingin berkontribusi? Bantu terjemahkan Cal.diy ke bahasa Anda.

<!-- ACKNOWLEDGEMENTS -->

## Ucapan Terima Kasih

Cal.diy dibangun di atas fondasi yang dibuat oleh [Cal.com](https://cal.com) dan para kontributor proyek aslinya. Terima kasih khusus kepada:

- [Vercel](https://vercel.com/)
- [Next.js](https://nextjs.org/)
- [Day.js](https://day.js.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Prisma](https://prisma.io/)