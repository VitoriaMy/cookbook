# Twinkle 仓库协作指南

本文件适用于整个仓库。更深层目录如有自己的 `AGENTS.md`，同时遵循该目录的约定。产品需求和运行说明见 [README.md](README.md)。

## 项目与术语

- Twinkle 是移动优先的三餐点菜应用。前端采用 Vite、Vue 3 Composition API、Vue Router、Pinia 和 Vant。使用 `src/components/ui/` 的统一组件，业务页面通过这层使用 Vant。项目采用 Vant，禁止引入 Element Plus。
- 底部导航为「点菜」「菜单」「食材」。「菜单」指按日期和餐次保存的安排，包含「今日菜单」「本月菜单」和买菜清单的「从菜单导入」。「菜谱」专指单道菜的用料和做法。「餐袋」指对应日期和餐次的点菜草稿及共享汇总。
- 沿用现有 Hash 路由。对文案、路由或静态资源的改动，检查 GitHub Pages 的 `/cookbook/` 子路径和局域网版的根路径。

## 开发与验证

CI 使用 Node.js 24 和 npm，以 `package-lock.json` 为安装依据。常用命令如下。

| 命令                   | 用途                                                              |
| ---------------------- | ----------------------------------------------------------------- |
| `npm ci`               | 按锁文件安装依赖                                                  |
| `npm run dev`          | 启动默认 Mock 开发版，端口为 `5173`                               |
| `npm test`             | 运行 Vitest 业务规则、Mock HTTP API 和 Pinia 测试                 |
| `npm run format:check` | 检查现有项目文件的格式                                            |
| `npm run build`        | 构建到 `dist/`                                                    |
| `npm run preview`      | 验证构建产物，默认端口为 `4173`                                   |
| `npm run test:e2e`     | 运行 Playwright，默认使用本机 Chrome，CI 使用 Playwright Chromium |

单独修改本文件时可运行 `npx prettier --check AGENTS.md` 和 `git diff --check`。涉及实际功能时，按改动范围运行对应测试，避免把整个仓库的格式化混进功能改动。

验证 Pages 构建产物时，构建和预览须使用相同的基础路径。

```sh
VITE_BASE_PATH=/cookbook/ VITE_USE_MOCK=true VITE_API_BASE_URL= npm run build
VITE_BASE_PATH=/cookbook/ PLAYWRIGHT_PREVIEW=true PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173/cookbook/ npm run test:e2e
```

布局改动优先覆盖窄手机、短横屏、平板横竖屏和同一页面内连续转屏。安装 Playwright WebKit 后，可以用 `PLAYWRIGHT_BROWSER=webkit npm run test:e2e -- test/e2e/layout.spec.js` 验证。弹窗还需检查长内容滚动、底部按钮和安全区。

回归测试按功能选择。`mobile.spec.js` 覆盖点菜、餐袋和菜单。`share.spec.js` 覆盖分享二维码、访客点菜和截止。`ingredients.spec.js`、`theme.spec.js` 和 `account.spec.js` 分别覆盖食材、主题和账号。

## 代码位置与边界

| 路径                                    | 主要职责                                                                   |
| --------------------------------------- | -------------------------------------------------------------------------- |
| `src/views/`、`src/components/`         | 页面、业务界面和复用组件，路由定义在 `src/router.js`                       |
| `src/components/ui/`                    | 按钮、弹窗、输入框、日期选择、图标、导航和反馈等基础组件                   |
| `src/stores/`                           | 按菜品与分类、餐袋与菜单安排、食材、账号、主题和界面状态拆分的 Pinia store |
| `src/api/`                              | API 模块和统一请求客户端，集中处理认证头、错误和超时                       |
| `src/domain/`                           | 日期与餐次、金额、配料、菜谱、分享订单和主题等业务规则                     |
| `src/server/handlers.js`                | Mock 和局域网版共用的 HTTP 处理、权限和输入校验                            |
| `src/mocks/`、`server/`                 | 浏览器 Mock 与 Node 局域网服务各自的持久化和启动入口                       |
| `src/utils/assets.js`、`public/assets/` | 部署路径感知的资源 URL 和静态素材                                          |
| `test/*.test.js`、`test/e2e/`           | 业务与 API 测试、浏览器交互及布局测试                                      |

- 业务数据通过 API 读写。浏览器存储由 Mock 仓储、会话、访客身份和主题偏好等现有逻辑管理。
- 修改 API 时检查两个运行模式，沿用 `{ data }` 和 `{ message }` 的响应格式。数据结构变化应兼容已有菜单、餐袋、菜谱和分享记录，沿用现有归一化与快照逻辑。
- 静态资源、请求路径和 Mock Service Worker 作用域应使用现有 `BASE_URL` 机制。避免在业务代码里写死 `/cookbook/` 或浏览器端 API 主机地址。

## 产品行为

- 按「日期＋餐次」隔离餐袋和菜单。金额按整数分存储和计算，以元展示。保存菜单时保留名称、价格、配料等历史快照。
- 单道菜的菜谱可分别填写用料和做法，也可粘贴全文。粘贴内容按纯文本处理，保留原文和换行。买菜清单用菜品的「具体配料」字段导入，按规范化后的名称去重，并跳过已有食材和清单项目。更新已有食材时同步待买项。
- 分享从餐袋发起。每个日期和餐次共用一个固定链接及一个点餐截止时间。分享人可在餐袋提前截止，局域网服务也会按时自动截止。截止后仅汇总一次，原链接继续显示只读记录。分享中的餐袋须先截止，再保存为这餐菜单。
- 分享页是独立点餐页，保持无主站导航。持链接的用户可查看共享餐袋和按人记录，写入权限以服务端校验为准。访客只能编辑本人提交的选择，只有分享人能修改截止时间或结束点餐。复测改动时覆盖访客权限、并发或重试、到点截止及截止后读取。

## 布局、主题与素材

- 用 CSS 的 Flex、Grid、容器查询和动态视口单位适配宽高变化，设备旋转时重新排布内容。组件固定尺寸以 `rem` 为基准，让内部内容区滚动。处理 `min-width: 0`、长文本换行、固定操作区和安全区等溢出边界。
- 根字号缩放由 [`public/viewport-rem.js`](public/viewport-rem.js) 与 [`public/viewport-rem.css`](public/viewport-rem.css) 处理。短横屏以实际窄边调节根字号。JavaScript 的视口逻辑限于更新根字号变量，组件宽高和布局切换由 CSS 负责。
- 颜色优先复用 `src/domain/themes.js` 的语义变量，星星人主题的定制样式在 `src/themes/starfolk.css`。新增界面应检查浅色和深色主题下的文字、表单、选中态及弹窗。
- 星星人素材沿用仓库中用户提供的形象。导航图标完整显示，未选中状态按场景区分，选中状态采用更大的正面图标和选中颜色。保留已有的字体授权文件和素材来源记录。

## 运行模式与发布

- GitHub Pages 是 HTTPS 静态预览，使用 Mock API，数据保存在当前浏览器的站点存储中。跨设备共享点菜使用局域网版。
- 局域网版通过 `npm run start:lan` 启动，默认端口为 `4174`。启动时通过环境变量提供 `TWINKLE_OWNER_PASSWORD`，可用 `TWINKLE_OWNER_USERNAME`、`TWINKLE_PORT` 和 `TWINKLE_DATA_DIR` 配置。默认数据目录为 `.twinkle-data/`，同一数据目录由一个服务进程使用。联调和测试使用临时数据目录，账号密码、令牌和实际业务数据不进入仓库。
- [Pages 工作流](.github/workflows/deploy.yml) 负责格式检查、测试、构建和部署。PR 用于验证，`main` 上的构建通过后部署。用户要求发布时，核对已推送的提交、Actions 结果和[在线预览](https://vitoriamy.github.io/cookbook/)。
- 保留工作区已有改动，提交只纳入本次任务的文件。向用户说明实际验证结果，并明确仍未验证的部分。
