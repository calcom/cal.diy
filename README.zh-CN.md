[English](./README.md) | 简体中文

> [!WARNING]  
> 使用风险自负。Cal.diy 是 Cal.com 的开源社区版，面向希望自行部署 Cal.diy 实例的用户。它严格推荐用于个人和非生产用途。请仔细阅读所有安装和配置步骤。自托管需要具备服务器管理、数据库管理以及保护敏感数据方面的高级知识。只有当你能够承担这些责任时再继续。

> [!TIP]
> 如果你需要任何商业级、企业级的日程安排基础设施，请使用 Cal.com，而不是 Cal.diy；你可以使用我们提供的托管服务，或在此申请本地部署（on-prem）的企业访问权限：<a href="https://cal.com/sales">https://cal.com/sales</a>

<!-- PROJECT LOGO -->
<p align="center">
  <a href="https://github.com/calcom/cal.diy">
   <img src="https://user-images.githubusercontent.com/8019099/210054112-5955e812-a76e-4160-9ddd-58f2c72f1cce.png" alt="Logo">
  </a>

  <h3 align="center">Cal.diy</h3>

  <p align="center">
    社区驱动的开源日程安排平台。
    <br />
    <a href="https://github.com/calcom/cal.diy"><strong>GitHub</strong></a>
    <br />
    <a href="https://github.com/calcom/cal.diy/issues">问题反馈</a>
    &middot;
    <a href="./CONTRIBUTING.md">贡献指南</a>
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

## 关于 Cal.diy

<img width="100%" alt="booking-screen" src="https://github.com/calcom/cal.diy/assets/8019099/407e727e-ff19-4ca4-bcae-049dca05cf02">

**Cal.diy** 是社区驱动的、完全开源的日程安排平台——它是 [Cal.com](https://cal.com) 的分支，移除了所有企业级/商业代码。

Cal.diy 采用 **100% MIT 许可**，没有任何专有的“企业版”功能。它专为希望完全掌控自己的日程安排基础设施、且不依赖任何商业组件的个人和自托管用户而设计。

### 与 Cal.com 有何不同？

- **没有企业级功能**——Teams、Organizations、Insights、Workflows、SSO/SAML 等仅限企业版（EE）的功能均已移除
- **无需许可证密钥**——开箱即用，不需要 Cal.com 账户或任何许可证
- **100% 开源**——整个代码库均采用 MIT 许可，没有“开放核心（Open Core）”的划分
- **由社区维护**——欢迎贡献，贡献会直接进入本项目（参见 [CONTRIBUTING.md](./CONTRIBUTING.md)）

> **注意：** Cal.diy 是一个自托管项目。不存在托管/代管版本，你需要在自己的基础设施上运行它。

### 技术栈

- [Next.js](https://nextjs.org/)
- [tRPC](https://trpc.io/)
- [React.js](https://reactjs.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Prisma.io](https://prisma.io/)
- [Daily.co](https://daily.co/)

<!-- GETTING STARTED -->

## 快速开始

要在本地运行起来，请按照下面这些简单步骤操作。

### 前置要求

运行 Cal.diy 需要以下环境。

- Node.js（版本：>=18.x）
- PostgreSQL（版本：>=13.x）
- Yarn _（推荐）_

> 如果你希望启用任何可用的集成，可能需要为每个集成获取额外的凭据。更多细节见下文[集成](#集成)部分。

## 开发

### 环境搭建

1. 克隆仓库（或 fork https://github.com/calcom/cal.diy/fork）

   ```sh
   git clone https://github.com/calcom/cal.diy.git
   ```

   > 如果你使用 Windows，请在具有管理员权限的 Git Bash 中执行以下命令：
   > `git clone -c core.symlinks=true https://github.com/calcom/cal.diy.git`

2. 进入项目目录

   ```sh
   cd cal.diy
   ```

3. 使用 yarn 安装依赖包

   ```sh
   yarn
   ```

4. 配置你的 `.env` 文件

   - 将 `.env.example` 复制为 `.env`
   - 使用 `openssl rand -base64 32` 生成密钥，并填入 `.env` 文件中的 `NEXTAUTH_SECRET`。
   - 使用 `openssl rand -base64 24` 生成密钥，并填入 `.env` 文件中的 `CALENDSO_ENCRYPTION_KEY`。

 > **Windows 用户：** 请将 `packages/prisma/.env` 符号链接替换为真实副本，以避免 Prisma 报错（`unexpected character / in variable name`）：
 >
 > ```sh
 > # Git Bash / WSL
 > rm packages/prisma/.env && cp .env packages/prisma/.env
 > ```

5. 设置 Node
   如果你的 Node 版本不满足文档中说明的项目要求，“nvm”（Node 版本管理器）可以让你使用项目所需的 Node 版本：

   ```sh
   nvm use
   ```

   你可能需要先安装该特定版本，然后再使用它：

   ```sh
   nvm install && nvm use
   ```

   你可以从[这里](https://github.com/nvm-sh/nvm)安装 nvm。

#### 使用 `yarn dx` 快速开始

> - **需要已安装 Docker 和 Docker Compose**
> - 会启动一个带有若干测试用户的本地 Postgres 实例——凭据会输出到控制台

```sh
yarn dx
```

**创建的默认凭据：**

| 邮箱 | 密码 | 角色 |
|-------|----------|------|
| `free@example.com` | `free` | 免费用户 |
| `pro@example.com` | `pro` | Pro 用户 |
| `trial@example.com` | `trial` | 试用用户 |
| `admin@example.com` | `ADMINadmin2022!` | 管理员用户 |
| `onboarding@example.com` | `onboarding` | 未完成引导流程 |

你可以使用其中任意一组凭据在 [http://localhost:3000](http://localhost:3000) 登录

> **提示**：若要查看完整的内置测试用户列表及其详细信息，请运行 `yarn db-studio` 并访问 [http://localhost:5555](http://localhost:5555)

#### 开发提示

1. 在你的 shell 脚本中添加 `export NODE_OPTIONS="--max-old-space-size=16384"`，以增大 node 进程的内存上限。或者，你也可以在运行应用前在终端中执行该命令。将 16384 替换为你希望分配给 node 进程的内存大小。

2. 在 .env 文件中添加 `NEXT_PUBLIC_LOGGER_LEVEL={level}`，以控制所有 tRPC 查询和变更的日志详细程度。\
   其中 {level} 可以是以下之一：

   `0` 表示 silly \
   `1` 表示 trace \
   `2` 表示 debug \
   `3` 表示 info \
   `4` 表示 warn \
   `5` 表示 error \
   `6` 表示 fatal

   当你在 .env 文件中设置 `NEXT_PUBLIC_LOGGER_LEVEL={level}` 时，会启用该级别及更高级别的日志。其工作方式如下：

   日志器会包含所有处于指定级别或更高级别的日志。例如： \

   - 如果你设置 `NEXT_PUBLIC_LOGGER_LEVEL=2`，则会记录从级别 2（debug）及以上的日志，即级别 2（debug）、3（info）、4（warn）、5（error）和 6（fatal）都会被记录。 \
   - 如果你设置 `NEXT_PUBLIC_LOGGER_LEVEL=3`，则会记录从级别 3（info）及以上的日志，即级别 3（info）、4（warn）、5（error）和 6（fatal）会被记录，而级别 2（debug）和级别 1（trace）会被忽略。 \

```sh
echo 'NEXT_PUBLIC_LOGGER_LEVEL=3' >> .env
```

例如，这样就会把日志级别设置为 info。

#### Gitpod 配置

1. 点击下方按钮，在 Gitpod 中打开本项目。

2. 这会在浏览器中打开一个已完全配置好的工作区，所有必要的依赖都已安装。

[![Open in Gitpod](https://gitpod.io/button/open-in-gitpod.svg)](https://gitpod.io/#https://github.com/calcom/cal.diy)

#### 手动配置

1. 在 `.env` 文件中配置环境变量。将 `<user>`、`<pass>`、`<db-host>` 和 `<db-port>` 替换为对应的值

   ```
   DATABASE_URL='postgresql://<user>:<pass>@<db-host>:<db-port>'
   ```

   <details>
   <summary>如果你不知道如何配置 DATABASE_URL，请按照以下步骤快速创建一个本地数据库</summary>

   1. 在本地[下载](https://www.postgresql.org/download/)并安装 PostgreSQL（如果尚未安装）。

   2. 执行 `createDB <DB name>` 创建你自己的本地数据库

   3. 现在用你创建的数据库打开 psql shell：`psql -h localhost -U postgres -d <DB name>`

   4. 在 psql shell 中执行 `\conninfo`，你会得到如下信息。
      ![image](https://user-images.githubusercontent.com/39329182/236612291-51d87f69-6dc1-4a23-bf4d-1ca1754e0a35.png)

   5. 现在提取所有信息并填入你的 DATABASE_URL。该 URL 大致如下
      `postgresql://postgres:postgres@localhost:5432/Your-DB-Name`。端口是可配置的，不一定非要是 5432。

   </details>

   如果你不想创建本地数据库，也可以考虑使用 railway.app、Northflank 或 render 等服务。
   

   - [使用 railway.app 配置 postgres 数据库](https://docs.railway.app/guides/postgresql)
   - [使用 Northflank 配置 postgres 数据库](https://northflank.com/guides/deploy-postgres-database-on-northflank)
   - [使用 render 配置 postgres 数据库](https://render.com/docs/databases)

2. 将 `.env` 中的 `DATABASE_URL` 复制粘贴到 `.env.appStore`。

3. 使用 Prisma schema（位于 `packages/prisma/schema.prisma`）配置数据库

   在开发环境中，运行：

   ```sh
   yarn workspace @calcom/prisma db-migrate
   ```

   在生产环境中，运行：

   ```sh
   yarn workspace @calcom/prisma db-deploy
   ```

  **Windows/PowerShell 用户注意：** 如果运行数据库部署脚本时报错 `Environment variable not found: DATABASE_DIRECT_URL`，可能是 Turbo 未能注入根目录 `.env` 中的变量。你可以在 PowerShell 中直接进入 prisma 包目录执行命令来绕过这个问题：

```powershell
cd packages/prisma
$env:DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/postgres"; $env:DATABASE_DIRECT_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/postgres"
npx prisma db push
cd ../..
```
   
4. 运行 [mailhog](https://github.com/mailhog/MailHog) 查看开发期间发送的邮件

   > **_注意：_** 当 `E2E_TEST_MAILHOG_ENABLED` 为 "1" 时必需

   ```sh
   docker pull mailhog/mailhog
   docker run -d -p 8025:8025 -p 1025:1025 mailhog/mailhog
   ```

5. 运行（开发模式）

   ```sh
   yarn dev
   ```

#### 创建你的第一个用户

##### 方式 1

1. 打开 [Prisma Studio](https://prisma.io/studio) 查看或修改数据库内容：

   ```sh
   yarn db-studio
   ```

1. 点击 `User` 模型以添加新的用户记录。
1. 填写 `email`、`username`、`password` 字段，并将 `metadata` 设置为空的 `{}`（记得用 [BCrypt](https://bcrypt-generator.com/) 加密你的密码），然后点击 `Save 1 Record` 创建你的第一个用户。
   > 新用户默认会被设置为 `TRIAL` 计划。你可以在 `packages/prisma/schema.prisma` 文件中按需调整此行为。
1. 打开浏览器访问 [http://localhost:3000](http://localhost:3000)，用你刚创建的第一个用户登录。

##### 方式 2

通过运行以下命令为本地数据库填充种子数据

```sh
cd packages/prisma
yarn db-seed
```

上述命令会用虚拟用户填充本地数据库。

### E2E 测试

请务必将环境变量 `NEXTAUTH_URL` 设置为正确的值。如果你在本地运行，正如 `.env.example` 中的文档所述，该值应为 `http://localhost:3000`。

```sh
# In a terminal just run:
yarn test-e2e

# To open the last HTML report run:
yarn playwright show-report test-results/reports/playwright-html-report
```

#### 问题排查

##### E2E 测试浏览器未安装

运行 `npx playwright install` 下载测试浏览器，以解决运行 `yarn test-e2e` 时的以下错误：

```
Executable doesn't exist at /Users/alice/Library/Caches/ms-playwright/chromium-1048/chrome-mac/Chromium.app/Contents/MacOS/Chromium
```

### 从旧版本升级

1. 拉取当前版本：

   ```sh
   git pull
   ```

1. 检查依赖是否有新增/更新/移除

   ```sh
   yarn
   ```

1. 通过运行以下命令中的<b>一个</b>来应用数据库迁移：

   在开发环境中，运行：

   ```sh
   yarn workspace @calcom/prisma db-migrate
   ```

   （某些情况下这会清空你的开发数据库）

   在生产环境中，运行：

   ```sh
   yarn workspace @calcom/prisma db-deploy
   ```

1. 检查 `.env` 变量是否有变更

   ```sh
   yarn predev
   ```

1. 启动服务器。在开发环境中，只需执行：

   ```sh
   yarn dev
   ```

   若要进行生产构建，例如执行：

   ```sh
   yarn build
   yarn start
   ```

1. 享受新版本吧。

<!-- DEPLOYMENT -->

## 部署

### Docker

Docker 镜像可在 DockerHub 上找到：[https://hub.docker.com/r/calcom/cal.diy](https://hub.docker.com/r/calcom/cal.diy)。

**ARM 用户注意**：拉取镜像时请使用 {version}-arm 后缀。例如：`docker pull calcom/cal.diy:v5.6.19-arm`。

#### 要求

请确保服务器/系统上已安装 `docker` 与 `docker compose`。大多数 Docker 工具（包括 Docker Desktop 和 Rancher Desktop）都会同时安装这两者。

注意：根据 Docker 文档，不带连字符的 `docker compose` 现在是使用 docker-compose 的主要方式。

#### 使用 Docker Compose 运行 Cal.diy

1. 克隆仓库

   ```bash
   git clone --recursive https://github.com/calcom/cal.diy.git
   ```

2. 进入目录

   ```bash
   cd cal.diy
   ```

3. 准备配置：将 `.env.example` 重命名为 `.env`，然后更新 `.env`

   ```bash
   cp .env.example .env
   ```

   大多数配置可以保持原样，关于配置项请参见下文[重要的运行时变量](#重要的运行时变量)。

   **必需的密钥**

   启动前，你必须为 `NEXTAUTH_SECRET` 和 `CALENDSO_ENCRYPTION_KEY` 生成安全的值。在生产环境中使用默认的 `secret` 占位符存在安全风险。

   生成 `NEXTAUTH_SECRET`（cookie 加密密钥）：

   ```bash
   openssl rand -base64 32
   ```

   生成 `CALENDSO_ENCRYPTION_KEY`（必须为 32 字节以用于 AES256）：

   ```bash
   openssl rand -base64 24
   ```

   用这些值更新你的 `.env` 文件：

   ```env
   NEXTAUTH_SECRET=<your_generated_secret>
   CALENDSO_ENCRYPTION_KEY=<your_generated_key>
   ```

   **推送通知（VAPID 密钥）**
   如果你看到类似下面的错误：

   ```
   Error: No key set vapidDetails.publicKey
   ```

   这意味着缺少 Web Push 相关的环境变量。
   你必须生成并设置 `NEXT_PUBLIC_VAPID_PUBLIC_KEY` 和 `VAPID_PRIVATE_KEY`。

   使用以下命令生成：

   ```bash
   npx web-push generate-vapid-keys
   ```

   然后更新你的 `.env` 文件：

   ```env
   NEXT_PUBLIC_VAPID_PUBLIC_KEY=your_public_key_here
   VAPID_PRIVATE_KEY=your_private_key_here
   ```

   请**不要**把真实密钥提交到 `.env.example`——只放占位符。

   更新 .env 文件中相应的值，然后继续。

4. （可选）运行以下命令预先拉取镜像：

   ```bash
   docker compose pull
   ```

5. 通过 docker compose 启动 Cal.diy

   要运行完整的技术栈（包含本地 Postgres 数据库、Cal.diy Web 应用和 Prisma Studio）：

   ```bash
   docker compose up -d
   ```

   要针对远程数据库运行 Cal.diy Web 应用和 Prisma Studio，请确保 `DATABASE_URL` 已配置为指向可用的数据库，然后运行：

   ```bash
   docker compose up -d calcom studio
   ```

   只运行 Cal.diy Web 应用时，请确保 `DATABASE_URL` 已配置为指向可用的数据库，然后运行：

   ```bash
   docker compose up -d calcom
   ```

   **注意：如需以附加模式运行以便调试，请从你要运行的命令中去掉 `-d`。**

6. 打开浏览器访问 [http://localhost:3000](http://localhost:3000)，或你定义的 NEXT_PUBLIC_WEBAPP_URL。首次运行 Cal.diy 时会初始化设置向导。创建你的第一个用户，即可开始使用！

   **首次设置提示（日历集成）**：在设置向导中，你可能会遇到一个看似必需的“连接你的日历”步骤。如果你此时不想连接日历，可以直接访问 `<NEXT_PUBLIC_WEBAPP_URL>/event-types` 进入仪表盘跳过该步骤。之后可以在“设置 > 集成”页面添加日历集成。

#### 更新 Cal.diy

1. 停止 Cal.diy 技术栈

   ```bash
   docker compose down
   ```

2. 拉取最新改动

   ```bash
   docker compose pull
   ```

3. 按需更新环境变量。
4. 重新启动 Cal.diy 技术栈

   ```bash
   docker compose up -d
   ```

#### 使用 Docker 从源码构建

1. 克隆仓库

   ```bash
   git clone https://github.com/calcom/cal.diy.git
   ```

2. 进入目录

   ```bash
   cd cal.diy
   ```

3. 将 `.env.example` 重命名为 `.env`，然后更新 `.env`

   关于配置项请参见下文[构建时变量](#构建时变量)。更新 .env 文件中相应的值，然后继续。

4. 构建 Cal.diy Docker 镜像：

   注意：由于应用配置的要求，构建过程中目前需要一个可用的数据库。

   a) 如果在其他地方托管，请在 .env 文件中配置 `DATABASE_URL`，并跳过下一步

   b) 如果需要本地或临时数据库，请通过 docker compose 启动本地数据库。

   ```bash
   docker compose up -d database
   ```

5. 通过 docker compose 构建 Cal.diy（必须提供 DOCKER_BUILDKIT=0，以便构建时使用网络桥接。此要求将在未来移除）

   ```bash
   DOCKER_BUILDKIT=0 docker compose build calcom
   ```

6. 通过 docker compose 启动 Cal.diy

   要运行完整的技术栈（包含本地 Postgres 数据库、Cal.diy Web 应用和 Prisma Studio）：

   ```bash
   docker compose up -d
   ```

   要针对远程数据库运行 Cal.diy Web 应用和 Prisma Studio，请确保 `DATABASE_URL` 已配置为指向可用的数据库，然后运行：

   ```bash
   docker compose up -d calcom studio
   ```

   只运行 Cal.diy Web 应用时，请确保 `DATABASE_URL` 已配置为指向可用的数据库，然后运行：

   ```bash
   docker compose up -d calcom
   ```

   **注意：如需以附加模式运行以便调试，请从你要运行的命令中去掉 `-d`。**

7. 打开浏览器访问 [http://localhost:3000](http://localhost:3000)，或你定义的 NEXT_PUBLIC_WEBAPP_URL。首次运行 Cal.diy 时会初始化设置向导。创建你的第一个用户，即可开始使用！

#### 配置

##### 重要的运行时变量

这些变量在运行时也必须提供

| 变量 | 描述 | 是否必需 | 默认值 |
| --- | --- | --- | --- |
| DATABASE_URL | 带凭据的数据库 URL——如果使用连接池，此项应指向该连接池 | 必需 | `postgresql://unicorn_user:magical_password@database:5432/calendso` |
| NEXT_PUBLIC_WEBAPP_URL | 站点的基 URL。注意：如果该值与构建时使用的值不同，容器启动时会有轻微延迟（用于更新静态构建的文件）。 | 可选 | `http://localhost:3000` |
| NEXTAUTH_URL | 认证服务器的位置。默认情况下，就是 Cal.diy Docker 实例本身。 | 可选 | `{NEXT_PUBLIC_WEBAPP_URL}/api/auth` |
| NEXTAUTH_SECRET | Cookie 加密密钥。必须与构建变量一致。生成方式：`openssl rand -base64 32` | 必需 | `secret` |
| CALENDSO_ENCRYPTION_KEY | 认证加密密钥（AES256 需要 32 字节）。必须与构建变量一致。生成方式：`openssl rand -base64 24` | 必需 | `secret` |

##### 构建时变量

如果你自行构建镜像，这些变量必须在 docker 构建时提供，可以通过更新 .env 文件来提供。目前，如果你需要修改这些变量，必须按照说明构建并发布你自己的镜像。

| 变量 | 描述 | 是否必需 | 默认值 |
| --- | --- | --- | --- |
| DATABASE_URL | 带凭据的数据库 URL——如果使用连接池，此项应指向该连接池 | 必需 | `postgresql://unicorn_user:magical_password@database:5432/calendso` |
| MAX_OLD_SPACE_SIZE | Nodejs/NPM 构建选项所需 | 必需 | 4096 |
| NEXTAUTH_SECRET | Cookie 加密密钥 | 必需 | `secret` |
| CALENDSO_ENCRYPTION_KEY | 认证加密密钥 | 必需 | `secret` |
| NEXT_PUBLIC_WEBAPP_URL | 注入静态文件的基 URL | 可选 | `http://localhost:3000` |
| NEXT_PUBLIC_WEBSITE_TERMS_URL | 自定义的服务条款网站 URL | 可选 | |
| NEXT_PUBLIC_WEBSITE_PRIVACY_POLICY_URL | 自定义的隐私政策网站 URL | 可选 | |
| CALCOM_TELEMETRY_DISABLED | 允许 Cal.diy 收集匿名使用数据（设置为 `1` 可禁用） | 可选 | |

#### 故障排查

##### SSL 终止（edge termination）

如果运行在处理 SSL 证书的负载均衡器之后，你需要添加环境变量 `NODE_TLS_REJECT_UNAUTHORIZED=0` 以避免请求被拒绝。仅当你清楚自己在做什么，并且信任将流量导向你服务的服务/负载均衡器时，才这样做。

##### Failed to commit changes: Invalid 'prisma.user.create()'

某些版本在 `metadata` 字段为空时可能无法创建用户。将字段值设为空的 json 对象 `{}` 应能解决此问题。此外，`id` 字段会自动递增，因此你也可以尝试把 `id` 的值留空。

##### CLIENT_FETCH_ERROR

如果你遇到此错误，可能是服务器的默认 Auth 回调把 WEBAPP_URL 用作了基 URL。容器不一定能访问与本机相同的 DNS，因此需要配置为能解析到自身。你可能可以通过设置 `NEXTAUTH_URL=http://localhost:3000/api/auth` 来修正，帮助后端回环到自身。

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

你可以在 [Railway](https://railway.app) 上部署 Cal.diy。Railway 团队还写了一篇关于在其平台部署的[详细博客文章](https://blog.railway.app/p/calendso)。

### Northflank

[![Deploy on Northflank](https://assets.northflank.com/deploy_to_northflank_smm_36700fb050.svg)](https://northflank.com/stacks/deploy-calcom)

你可以在 [Northflank](https://northflank.com) 上部署 Cal.diy。Northflank 团队还写了一篇关于在其平台部署的[详细博客文章](https://northflank.com/guides/deploy-calcom-with-northflank)。

### Vercel

由于免费计划对无服务器函数数量有限制，目前使用 Vercel 部署此应用需要 Vercel Pro 计划。

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fcalcom%2Fcal.diy&env=DATABASE_URL,NEXT_PUBLIC_WEBAPP_URL,NEXTAUTH_URL,NEXTAUTH_SECRET,CRON_API_KEY,CALENDSO_ENCRYPTION_KEY&envDescription=See%20all%20available%20env%20vars&envLink=https%3A%2F%2Fgithub.com%2Fcalcom%2Fcal.diy%2Fblob%2Fmain%2F.env.example&project-name=cal&repo-name=cal.diy&build-command=cd%20../..%20%26%26%20yarn%20build&root-directory=apps%2Fweb%2F)

### Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/calcom/docker)

### Elestio

[![Deploy on Elestio](https://elest.io/images/logos/deploy-to-elestio-btn.png)](https://elest.io/open-source/cal.com)

<!-- LICENSE -->

## 许可证

Cal.diy 完全开源，采用 [MIT 许可证](https://opensource.org/license/mit) 授权。

与 Cal.com 的“开放核心（Open Core）”模式不同，Cal.diy **没有商业/企业级代码**。整个代码库都在同一开源许可下提供。

## 启用内容安全策略（Content Security Policy）

- 设置环境变量 `CSP_POLICY="non-strict"`，即可启用 [Strict CSP](https://web.dev/strict-csp/)（`style-src` 中的 `unsafe-inline` 除外）。如果你的实例有自定义改动，可能需要修改代码以使其兼容 CSP。目前，严格 CSP 仅在登录页启用。在其他 SSR 页面上，它以仅报告（report-only）模式启用，用于检测潜在问题。SSG 页面尚未支持。

## 集成

### 获取 Google API 凭据

1. 打开 [Google API Console](https://console.cloud.google.com/apis/dashboard)。如果你的 Google Cloud 订阅中没有项目，需要先创建一个项目再继续。在 Dashboard 面板中，选择“启用 API 和服务”。
2. 在搜索框中输入 calendar，然后选择 Google Calendar API 的搜索结果。
3. 启用所选 API。
4. 接下来，从侧边栏进入 [OAuth consent screen](https://console.cloud.google.com/apis/credentials/consent)。选择应用类型（内部或外部），并在第一页填写应用的基本信息。
5. 在第二页的 Scopes 中，选择 Add or Remove Scopes。搜索 Calendar.event，选择 scope 值为 `.../auth/calendar.events`、`.../auth/calendar.readonly` 的 scope，然后选择 Update。
6. 在第三页（Test Users）中，添加你将使用的 Google 账号。确保向导最后一页的信息正确，你的同意屏幕就配置好了。
7. 现在从侧边栏选择 [Credentials](https://console.cloud.google.com/apis/credentials)，然后选择 Create Credentials。选择 OAuth Client ID 选项。
8. 将应用类型选择为 Web Application。
9. 在 Authorized redirect URI's 下，选择 Add URI，然后添加 URI `<Cal.diy URL>/api/integrations/googlecalendar/callback` 和 `<Cal.diy URL>/api/auth/callback/google`，其中 Cal.diy URL 替换为你的应用运行的 URI。
10. 密钥创建完成后，你将被重定向回 Credentials 页面。在 OAuth 2.0 Client IDs 下选择新生成的 client ID。
11. 选择 Download JSON。将该文件的内容复制，并把整个 JSON 字符串粘贴到 `.env` 文件中作为 `GOOGLE_API_CREDENTIALS` 的值。

#### _将 Google 日历添加到 Cal.diy App Store_

添加 Google 凭据后，你现在可以把 Google Calendar 应用添加到 App Store 了。
你可以通过运行以下命令重新填充 App Store

```
cd packages/prisma
yarn seed-app-store
```

你还需要完成几个额外步骤来激活 Google Calendar 应用。
请务必完成“获取 Google API 凭据”一节。之后执行以下操作

1. 添加额外的重定向 URL `<Cal.diy URL>/api/auth/callback/google`
1. 在 'OAuth consent screen' 下点击“PUBLISH APP”

### 获取 Microsoft Graph Client ID 和 Secret

1. 打开 [Azure App Registration](https://portal.azure.com/#blade/Microsoft_AAD_IAM/ActiveDirectoryMenuBlade/RegisteredApps) 并选择 New registration
2. 为你的应用命名
3. 将 **Who can use this application or access this API?** 设置为 **Accounts in any organizational directory (Any Azure AD directory - Multitenant)**
4. 将 **Web** 重定向 URI 设置为 `<Cal.diy URL>/api/integrations/office365calendar/callback`，其中 Cal.diy URL 替换为你的应用运行的 URI。
5. 将 **Application (client) ID** 作为 `.env` 中 **MS_GRAPH_CLIENT_ID** 的值
6. 点击 **Certificates & secrets** 创建新的 client secret，并将该值作为 **MS_GRAPH_CLIENT_SECRET**

### 获取 Zoom Client ID 和 Secret

1. 打开 [Zoom Marketplace](https://marketplace.zoom.us/) 并使用你的 Zoom 账号登录。
2. 在右上角点击 "Develop" => "Build App"。
3. 选择 "General App"，点击 "Create"。
4. 为你的应用命名。
5. 在 "Select how the app is managed" 中选择 "User-managed app"。
6. 如果被询问，取消勾选将应用发布到 Zoom App Marketplace 的选项。
7. 现在将 Client ID 和 Client Secret 复制到你的 `.env` 文件中的 `ZOOM_CLIENT_ID` 和 `ZOOM_CLIENT_SECRET` 字段。
8. 在 "OAuth Information" 下将 "OAuth Redirect URL" 设置为 `<Cal.diy URL>/api/integrations/zoomvideo/callback`，其中 Cal.diy URL 替换为你的应用运行的 URI。
9. 同时将上面的重定向 URL 添加为允许列表 URL，并启用 "Subdomain check"。确保表单下方显示 "saved"。
10. 你不需要提供应用的基本信息。直接点击 "Scopes"，然后点击 "+ Add Scopes"。在左侧，
    1. 点击 "Meeting" 类别并勾选 `meeting:write:meeting` scope。
    2. 点击 "User" 类别并勾选 `user:read:settings` scope。
11. 点击 "Done"。
12. 一切就绪。现在你可以在 Cal.diy 设置中轻松添加 Zoom 集成了。

### 获取 Daily API 凭据

1. 打开 [Daily.co](https://daily.co/) 并创建账号。
2. 在你的控制台中，进入 [developers](https://dashboard.daily.co/developers) 标签页。
3. 复制你的 API key。
4. 现在将 API key 粘贴到你的 `.env` 文件中的 `DAILY_API_KEY` 字段。
5. 如果你拥有 [Daily Scale Plan](https://daily.co/pricing)，将 `DAILY_SCALE_PLAN` 变量设置为 `true`，以便使用视频录制等功能。

### 获取 Basecamp Client ID 和 Secret

1. 访问 [37 Signals Integrations Dashboard](launchpad.37signals.com/integrations) 并登录。
2. 点击 Register one now 链接注册新应用。
3. 填写你的公司信息。
4. 选择 Basecamp 4 作为要集成的产品。
5. 将 OAuth 的 Redirect URL 设置为 `<Cal.diy URL>/api/integrations/basecamp3/callback`，其中 Cal.diy URL 替换为你的应用运行的 URI。
6. 点击 done，并将 Client ID 和 secret 复制到 `BASECAMP3_CLIENT_ID` 和 `BASECAMP3_CLIENT_SECRET` 字段。
7. 将 `BASECAMP3_CLIENT_SECRET` 环境变量设置为 `{your_domain} ({support_email})`。

### 获取 HubSpot Client ID 和 Secret

1. 打开 [HubSpot Developer](https://developer.hubspot.com/) 并登录你的账号，或创建一个新账号。
2. 在 Developer 账号主页中，进入 "Manage apps"。
3. 点击右上角的 "Create legacy app" 按钮，选择 public app。
4. 在 "App info" 标签页填写你想要的信息
5. 进入 "Auth" 标签页
6. 现在将 Client ID 和 Client Secret 复制到你的 `.env` 文件中的 `HUBSPOT_CLIENT_ID` 和 `HUBSPOT_CLIENT_SECRET` 字段。
7. 将 OAuth 的 Redirect URL 设置为 `<Cal.diy URL>/api/integrations/hubspot/callback`，其中 Cal.diy URL 替换为你的应用运行的 URI。
8. 在页面底部的 "Scopes" 部分，确保为 `crm.objects.contacts` 和 `crm.lists` 这两个 scope 选择 "Read" 和 "Write"。
9. 点击底部的 "Save" 按钮。
10. 一切就绪。现在你在 Cal.diy 中创建的预订都会作为会议出现在 HubSpot 中，供你的联系人查看。

### 获取 Webex Client ID 和 Secret

[参见 Webex Readme](./packages/app-store/webex/)

### 获取 ZohoCRM Client ID 和 Secret

1. 打开 [Zoho API Console](https://api-console.zoho.com/) 并登录你的账号，或创建一个新账号。
2. 在 API 控制台页面中，进入 "Applications"。
3. 点击右上角的 "ADD CLIENT" 按钮，选择 "Server-based Applications"。
4. 在 "Client Details" 标签页填写你想要的信息
5. 进入 "Client Secret" 标签页。
6. 现在将 Client ID 和 Client Secret 复制到你的 `.env` 文件中的 `ZOHOCRM_CLIENT_ID` 和 `ZOHOCRM_CLIENT_SECRET` 字段。
7. 将 OAuth 的 Redirect URL 设置为 `<Cal.diy URL>/api/integrations/zohocrm/callback`，其中 Cal.diy URL 替换为你的应用运行的 URI。
8. 在 "Settings" 部分，如果你希望所有数据中心使用相同的 OAuth 凭据，请勾选 "Multi-DC" 选项。
9. 点击底部的 "Save"/ "UPDATE" 按钮。
10. 一切就绪。现在你可以在 Cal.diy 设置中轻松添加 ZohoCRM 集成了。

### 获取 Zoho Calendar Client ID 和 Secret

[按照以下步骤操作](./packages/app-store/zohocalendar/)

### 获取 Zoho Bigin Client ID 和 Secret

[按照以下步骤操作](./packages/app-store/zoho-bigin/)

### 获取 Pipedrive Client ID 和 Secret

[按照以下步骤操作](./packages/app-store/pipedrive-crm/)

### 使用 Unkey 进行速率限制

Cal.diy 使用 [Unkey](https://unkey.com) 进行速率限制。这是一个可选功能，自托管时不需要。

如果你想启用速率限制：

1. 在 [unkey.com](https://unkey.com) 注册账号
2. 创建一个具有
   `ratelimit.create_namespace` 和 `ratelimit.limit` 权限的 Root key
3. 将 root key 复制到你的 `.env` 文件中的 `UNKEY_ROOT_KEY` 字段

注意：如果你未配置 Unkey，Cal.diy 将正常运行，只是不启用速率限制。

## 贡献

我们欢迎贡献！无论是修正拼写错误、改进文档，还是构建新功能，你的帮助都会让 Cal.diy 变得更好。

> **重要：** Cal.diy 是一个社区分支。对本仓库的贡献**不会**流入 Cal.com 的生产平台。详情参见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

- 查看我们的[贡献指南](./CONTRIBUTING.md)了解详细步骤。
- 请遵循我们的编码规范和提交信息约定，以保持项目的一致性。

即使是小的改进也很重要——感谢你帮助我们一起成长！

### 适合新手的问题

我们有一个 [help wanted](https://github.com/calcom/cal.diy/issues?q=is:issue+is:open+label:%22%F0%9F%99%8B%F0%9F%8F%BB%E2%80%8D%E2%99%82%EF%B8%8Fhelp+wanted%22) 列表，其中包含范围相对有限的小功能和缺陷。这是开始参与、积累经验并熟悉我们贡献流程的好地方。

<!-- CONTRIBUTORS -->

### 贡献者

<a href="https://github.com/calcom/cal.diy/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=calcom/cal.diy" />
</a>

<!-- TRANSLATIONS -->

### 翻译

不会写代码但也想贡献？帮助把 Cal.diy 翻译成你的语言。

<!-- ACKNOWLEDGEMENTS -->

## 致谢

Cal.diy 建立在 [Cal.com](https://cal.com) 及其众多原始项目贡献者所奠定的基础之上。特别感谢：

- [Vercel](https://vercel.com/)
- [Next.js](https://nextjs.org/)
- [Day.js](https://day.js.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Prisma](https://prisma.io/)
