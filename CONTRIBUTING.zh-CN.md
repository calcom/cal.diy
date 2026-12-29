# 为 Cal.diy 做贡献

> **重要提示：** Cal.diy 是 Cal.com 的一个由社区驱动的开源分支项目。在此提交的贡献**不会**被合并到 Cal.com 的生产服务中——Cal.com 现已闭源。本仓库由社区基于 MIT 许可证独立维护。

正是因为有了各种贡献，开源社区才成为一个学习、激发灵感和创造的绝佳场所。我们**非常感谢**您做出的任何贡献。

## 社区守则（适用于 PR 和 Issue）

### 👥 避免重复工作

在提交新的 Issue 或 PR 之前，请先在 [Issues](https://github.com/calcom/cal.diy/issues) 或 [Pull Requests](https://github.com/calcom/cal.diy/pulls) 中检查是否已经存在相同内容。

### ✅ 仅处理已获批准的 Issue

对于功能请求，请等待核心团队成员批准并移除 `🚨 needs approval` 标签后，再开始编码或提交 PR。

对于缺陷、安全、性能、文档等问题，您可以立即开始编码——即使 `🚨 needs approval` 标签仍然存在。

我们非常重视新的功能创意，但为了保持产品方向的一致性，这些创意必须经过评审和批准流程。

### 🚫 不要只丢一个链接

请避免在没有任何背景说明的情况下发布第三方链接（例如 Slack 讨论串或 Linear 工单）。GitHub 上的 Issue 或 PR 应当能够独立说明问题——评审者不应该为了理解背景而在多个工具之间到处查找信息。

### 👀 像评审者一样思考

请站在评审者的角度考虑。如果您是第一次阅读这些内容，您会想知道什么？是否有需要澄清的关键决策、目标或限制条件？这个 PR 是否默认读者了解某些并不显而易见的知识？是否有应当附上链接的相关 Issue 或之前的 PR？

### 🧵 补充来自私有渠道的背景信息

如果任务源自私下交流（例如 Slack），请花点时间提取相关细节，并将其写入 GitHub 的 Issue 或 PR 中。请避免分享敏感信息，但要确保记录下重要的决策理由。

> 示例：  
> “有用户请求通过功能 X 来解决问题 Y。我考虑了 A、B、C 三种方案，最终选择了 C，理由如下……”

### 📚 把它当作文档来写

GitHub 是大家共享的事实来源。每一个 Issue 和 PR 都有助于对代码库的长期理解。请写得足够清楚，让某个人（也可能就是您自己）在几个月后回看时，仍能明白当时发生了什么以及为什么这样做。

### ✅ 在 PR 顶部进行总结

即使代码改动很小或一目了然，一段简短的文字总结也能帮助评审者快速理解您的意图。您可以使用 GitHub Copilot 的自动摘要功能，但请务必核实其内容是否准确、相关。

### 🔗 使用 GitHub 关键字自动关联 Issue

请在 PR 描述中使用 “Closes #123” 或 “Fixes #456” 这样的语句。这会自动将您的 PR 关联到相应的 Issue，并在合并后关闭该 Issue，使所有内容保持可追溯、有条理。

### 🧪 说明测试了什么（以及如何测试）

请说明您是如何验证改动的。不需要面面俱到——只要足以让评审者确信改动经过测试并能按预期工作即可。

> 示例：  
> “已在本地使用模拟数据进行测试，并确认该流程在预发布环境中运行正常。”

### 🧠 假设未来的您不会记得

写作时请考虑到将来。如果存在权衡取舍、边界情况或临时解决方案，请清楚地记录下来，以免日后遗漏或被误解。

## 优先级

<table>
  <tr>
    <td><strong>Issue 类型</strong></td>
    <td><strong>优先级</strong></td>
  </tr>
  <tr>
    <td>小幅改进、非核心功能请求</td>
    <td>
      <a href="https://github.com/calcom/cal.diy/issues?q=is:issue+is:open+sort:updated-desc+label:%22Low+priority%22">
        <img src="https://img.shields.io/badge/-Low%20Priority-green" alt="Low Priority">
      </a>
    </td>
  </tr>
  <tr>
    <td>令人困惑的用户体验（但功能仍可使用）</td>
    <td>
      <a href="https://github.com/calcom/cal.diy/issues?q=is:issue+is:open+sort:updated-desc+label:%22Medium+priority%22">
        <img src="https://img.shields.io/badge/-Medium%20Priority-yellow" alt="Medium Priority">
      </a>
    </td>
  </tr>
  <tr>
    <td>核心功能（预订页面、可用时间、时区计算）</td>
    <td>
      <a href="https://github.com/calcom/cal.diy/issues?q=is:issue+is:open+sort:updated-desc+label:%22High+priority%22">
        <img src="https://img.shields.io/badge/-High%20Priority-orange" alt="High Priority">
      </a>
    </td>
  </tr>
  <tr>
    <td>核心缺陷（登录、预订页面、电子邮件无法正常工作）</td>
    <td>
      <a href="https://github.com/calcom/cal.diy/issues?q=is:issue+is:open+sort:updated-desc+label:Urgent">
        <img src="https://img.shields.io/badge/-Urgent-red" alt="Urgent">
      </a>
    </td>
  </tr>
</table>

## 文件命名规范

为了确保一致性并便于模糊查找文件，我们对**服务（service）**、**仓储（repository）**以及其他基于类的文件遵循以下命名规范。

### 仓储文件

- 仓储类文件名必须包含 `Repository` 后缀。
- 如果仓储基于某项特定技术（例如 Prisma），请将该技术名称作为文件名和类名的前缀。
- 文件名必须与导出的类名完全一致（PascalCase）。

**命名模式：**

`Prisma<Entity>Repository.ts`

**示例：**

```ts
// File: PrismaAppRepository.ts
export class PrismaAppRepository { ... }

// File: PrismaMembershipRepository.ts
export class PrismaMembershipRepository { ... }
```

这样可以避免出现 app.ts 这类含义模糊的文件名，并让文件在编辑器中更容易被找到。

### 服务文件

- 服务类文件名必须包含 Service 后缀。
- 文件名应使用 PascalCase，并与导出的类名一致。
- 命名应当具体——避免使用 AppService.ts 这类过于笼统的名称。

**命名模式：**

`<Entity>Service.ts`

**示例：**

```ts
// File: MembershipService.ts
export class MembershipService { ... }

// File: HashedLinkService.ts
export class HashedLinkService { ... }
```

**注意：**

- 新文件必须避免使用 .service.ts 或 .repository.ts 这类点号后缀；现有代码库中的此类文件将逐步迁移。
- 我们仍然保留 .test.ts、.spec.ts 和 .types.ts 等后缀，用于各自对应的场景。

## 开发

[参见 README](https://github.com/calcom/cal.diy#development)

## 构建

您可以使用以下命令构建项目：

```bash
yarn build
```

在推送代码之前，请确保能够成功完成完整的生产环境构建。

## 测试

关于如何添加新测试的更多信息即将发布。

### 运行测试

[参见 README](https://github.com/calcom/cal.diy#e2e-testing)

#### 解决问题

##### 未安装 E2E 测试浏览器

如果运行 `yarn test-e2e` 时出现下面的错误，请运行 `npx playwright install` 下载测试浏览器以解决该问题：

```
Executable doesn't exist at /Users/alice/Library/Caches/ms-playwright/chromium-1048/chrome-mac/Chromium.app/Contents/MacOS/Chromium
```

## 代码检查

检查代码格式：

```sh
yarn lint
```

如果出现错误，请务必在提交之前修复。

## 发起 Pull Request

### 保持 PR 小而专注

大型 PR 难以评审，也更容易出错。我们强烈建议提交更小、独立完整的 PR：

- **规模限制**：每个 PR 的代码改动应少于 500 行，修改的代码文件应少于 10 个（不包括文档、锁文件和自动生成的文件）
- **单一职责**：每个 PR 应只处理一件事（一个功能、一个缺陷修复或一次重构）
- **拆分大型改动**：如果您的任务需要大量改动，请将其拆分为多个可以独立评审和合并的 PR

**如何拆分大型改动：**
- 将数据库/数据结构（schema）改动与应用逻辑分开
- 尽可能将前端和后端改动分开
- 在添加新功能之前，先用单独的 PR 完成前期的重构工作
- 按依赖顺序创建 PR（先基础设施，后功能）

### PR 检查清单

- 创建 PR 时，请务必[勾选 “Allow edits from maintainers”（允许维护者编辑）选项](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/allowing-changes-to-a-pull-request-branch-created-from-a-fork)。（如果您是[从属于某个组织的派生仓库提交贡献](https://github.com/orgs/community/discussions/5634)，则没有此选项）
- 如果您的 PR 涉及或修复了某个 Issue，请在 PR 描述中添加 `refs #XXX` 或 `fixes #XXX`。请将 `XXX` 替换为相应的 Issue 编号。更多信息请参阅[将 Pull Request 关联到 Issue](https://docs.github.com/en/issues/tracking-your-work-with-issues/linking-a-pull-request-to-an-issue)。
- 按要求填写 PR 模板。
- 开发集成功能时，请查阅[应用贡献指南](./packages/app-store/CONTRIBUTING.md)。
- 最后，请确保您的分支保持最新（例如，点击 GitHub PR 页面上的 `Update branch` 按钮）。
