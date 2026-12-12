# Twinkle

手机优先的三餐点菜与菜谱管理应用。使用 Vite、Vue 3 Composition API、Vue Router、Pinia、Vant 4 和 MSW Mock API。

## 本地运行

```sh
npm ci
npm run dev
```

默认地址为 `http://127.0.0.1:5173/`。页面高度以 CSS `100vh` 为基准，支持动态视口单位的浏览器会用 `100dvh` 和 `100dvw` 限制页面的高度和宽度。容器查询根据应用区域实际的宽度和宽高比选择布局，旧浏览器使用 CSS 媒体查询。高屏和窄屏使用底部餐袋，月历详情和买菜清单纵向排列，菜品分类可以换行。宽屏空间充足时显示右侧餐袋和并排内容。Node.js 使用 Vite 支持的版本，当前项目已在 Node 24.13.0 下验证。

开发和预览服务均监听 `0.0.0.0`，允许局域网访问。同一 Wi-Fi 下的手机可打开终端打印的 `Network` 地址，例如 `http://电脑局域网IP:5173/`；预览服务默认端口为 `4173`，具体以终端输出为准。修改配置后需重启服务。

```sh
npm test           # 业务规则、Mock HTTP API、Pinia 集成测试
npm run test:e2e   # 手机和平板浏览器操作、布局测试，本机使用已安装的 Chrome
npm run build     # 生产构建，输出 dist/
npm run preview   # 预览构建结果
npm run format:check
```

CI 中执行浏览器测试前运行 `npx playwright install chromium`，并设置 `CI=1`。

用 WebKit 模拟 iPad，验证同一页面内连续转屏：

```sh
npx playwright install webkit
PLAYWRIGHT_BROWSER=webkit npm run test:e2e -- --grep '大平板连续转屏'
```

## 局域网跨设备点菜

在内部主机设置发起人的密码，再启动共享版。

```sh
npm ci
export TWINKLE_OWNER_PASSWORD='换成自己的密码'
npm run start:lan
```

默认账号为 `twinkle`，服务监听 `4174`。发起人和访客都使用内网主机的地址访问，例如 `http://192.168.1.10:4174/`。可通过 `TWINKLE_OWNER_USERNAME`、`TWINKLE_PORT` 和 `TWINKLE_DATA_DIR` 修改账号、端口和数据目录。数据默认写入主机的 `.twinkle-data/`，同一个数据目录运行一个服务进程。

GitHub Pages 和默认开发模式使用浏览器内的 Mock 数据，分享链接可在当前浏览器预览。跨设备收单使用局域网共享版，数据由该主机统一保存。此前仅存在于浏览器中的 Mock 菜单和菜谱不随服务启动迁移。

## GitHub Pages 自动部署

工作流位于 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)。推送到 `main` 后自动安装依赖、检查格式、运行单元 / API 测试、构建站点，并对构建产物运行手机浏览器测试，全部通过才部署。PR 只检查和构建，不发布；也可在 Actions 页面手动触发。

首次使用需要仓库管理员进行一次配置：

1. 打开仓库 [Settings → Pages](https://github.com/VitoriaMy/cookbook/settings/pages)，在 **Build and deployment → Source** 选择 **GitHub Actions**。
2. 确认 [Settings → Actions → General](https://github.com/VitoriaMy/cookbook/settings/actions) 已允许 GitHub Actions 及工作流中使用的官方 `actions/*`。工作流已声明 `contents: read`、部署任务的 `pages: write` 和 `id-token: write`，无需设置自定义 token 或 Secret，也无需把仓库默认 token 权限改成全部读写。
3. 将代码推送到 `main`，在 [Actions](https://github.com/VitoriaMy/cookbook/actions) 查看 **Build and deploy to GitHub Pages**。如果代码已推送才开启 Pages，可手动运行工作流或重跑失败任务。
4. 部署成功后访问 [https://vitoriamy.github.io/cookbook/](https://vitoriamy.github.io/cookbook/)。如果 `github-pages` 环境设置了审批或分支限制，需要允许 `main` 部署并按仓库规则审批。

默认无需配置 Repository Variables。工作流根据仓库名生成 `/cookbook/` 路径，并显式启用 Mock API；线上没有真实后端，数据仍保存在每位访问者自己的浏览器中。GitHub Pages 使用 HTTPS，可运行 Mock Service Worker。

| 可选变量         | 配置位置                                               | 默认值 / 用途                                                                        |
| ---------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `VITE_BASE_PATH` | Settings → Secrets and variables → Actions → Variables | 默认为 `/仓库名/`；使用自定义域名或用户主页仓库时设置为 `/`。必须以 `/` 开头和结尾。 |

Vite 资源、菜品图片、Mock API 请求和 Service Worker 的作用域都跟随部署路径；路由使用 Hash 模式，刷新 `/#/recipes/today` 等页面不需要服务器重写规则。

本地复现 Pages 构建和浏览器测试：

```sh
VITE_BASE_PATH=/cookbook/ VITE_USE_MOCK=true VITE_API_BASE_URL= npm run build
VITE_BASE_PATH=/cookbook/ PLAYWRIGHT_PREVIEW=true PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173/cookbook/ npm run test:e2e
```

部署依据：[GitHub Pages 自定义工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)、[Vite GitHub Pages 部署](https://vite.dev/guide/static-deploy.html#github-pages)。

## 功能

- **个人资料**：点击右上角头像打开登录弹窗。Mock 体验账号为 `twinkle`，密码为 `twinkle-demo`。访客可浏览菜单、菜谱和食材，登录后可修改数据，并在备选头像中选择和修改昵称。资料、登录状态和菜谱保存在当前浏览器中。
- **点菜**：先选择日期和早 / 午 / 晚餐；左侧菜品大类、右侧图片和价格；按名称或配料搜索；增减份数；点击图片查看完整配料。
- **菜单管理**：添加 / 编辑 / 删除菜品，自定义分类，填写价格、配料和介绍，上传 JPG / PNG / WebP 图片。图片在浏览器内压缩，最大接收 10 MB 原图。
- **分类管理**：在点菜页开启「管理菜单」，进入「管理分类」添加分类、改名、上下移动或删除。改名会同步更新菜单菜品；删除分类时，里面的菜品会移入「未分类」。分类和排序在刷新后保留。
- **独立餐袋**：按“日期 + 餐次”隔离，草稿自动保留；点击保存才进入菜谱；重新调整时从已有菜谱继续编辑。
- **分享点菜**：登录并选好餐次后，点击「分享点菜」即可预览当前主题的二维码，点击「保存」下载图片。每天每餐使用同一个链接，修改有效期会重新计时。分享链接打开独立点菜页，所有人都能查看该餐的全部点菜记录，访客可在原浏览器修改自己的选择。分享人从「查看共享点菜」进入并结束点菜后，记录变为只读，访客所选菜品汇入对应餐袋。
- **菜谱**：底部进入「菜谱」，页内切换今日和本月。今日可以按餐次查看菜品、份数和金额，追加或移除菜品。本月可以切换月份，查看每天的餐次与总价，并进入任一天的详细菜谱。
- **现有食材和买菜清单**：在底部「食材」按 11 类勾选家里已有的食材，支持搜索和自定义添加。买菜清单可手动添加、勾选已买和移除食材，也可确认后一次清空待买项。按日期和餐次预览已保存菜谱，可按食材、菜品、餐次或当前筛选范围选择配料，再统一加入待买。导入按食材名称去重，跳过已有食材和清单项目。今日菜谱可直接进入对应日期和餐次的导入界面。
- **内置主题**：点击顶部「主题」切换松间绿、暖杏茶、海盐蓝、静夜、黑粉和星星人。主题即时应用于三个页面和弹层，刷新后保留选择。黑粉使用哑黑底色与玫瑰粉强调色。星星人使用柠檬奶油色、复古格纹和随项目部署的 [小赖字体](https://github.com/lxgw/kose-font)（WOFF2，覆盖常用简体中文与拉丁字母，[SIL OFL 1.1](public/licenses/xiaolai-OFL.txt)）。底栏未选中时，角色分别在备餐、读菜谱和整理食材，选中后换成稍大的正面形象。
- 所有价格以整数“分”存储和计算，页面显示“元”。没有营养或能量字段。

## 目录与分层

```text
src/
  api/                 # 统一 fetch 客户端与菜单、菜谱、食材 API
  mocks/               # MSW 请求处理、Mock 数据持久化
  stores/              # 模块化全局 Pinia store
    menu.js            # 菜品、分类、菜单增删改
    planner.js         # 已保存菜谱、餐袋草稿、统计、异步操作
    ui.js              # 当前日期 / 餐次、菜单筛选、月历选择
    theme.js           # 主题偏好、持久化与全局配色
    ingredients.js     # 现有食材、买菜清单与导入操作
    index.js           # Pinia 实例及统一导出
  domain/planner.js    # 纯业务规则、金额和日期工具、初始菜单
  components/
    ui/                # Vant 统一封装与主题入口
    DishEditor.vue     # 手动新增 / 编辑菜单菜品
    DishDetail.vue     # 图片及配料详情
    MealPicker.vue     # 先选餐次
    MealCard.vue       # 单餐菜谱卡片
    QuantityControl.vue
  views/               # 点菜、今日菜谱、本月菜谱、食材
  router.js
  styles.css           # 移动布局、统一设计变量、Vant 主题
test/
  *.test.js            # Vitest 业务与 API 集成测试
  e2e/mobile.spec.js   # Playwright 手机端操作测试
  e2e/layout.spec.js   # 小屏、横屏、平板、长文本及弹层布局测试
  e2e/theme.spec.js    # 主题切换、刷新恢复、跨页与弹层一致性
  e2e/ingredients.spec.js # 勾选已有食材、导入和管理清单
```

页面和业务组件通过 `components/ui` 使用基础组件，不直接导入 Vant；Pinia actions 通过 `api/` 访问数据，不直接读写 localStorage。基础组件包括按钮、输入框、搜索框、底部弹层、日期选择、空状态、底部导航与统一反馈。

## Mock API 和后端替换

默认在开发和构建预览中启用 MSW，先等待 Worker 就绪，再挂载 Vue。请求通过真实的 `fetch` 调用，由 MSW 在网络层拦截，模拟 160ms 延迟。Mock 数据库保存在当前浏览器当前站点的 localStorage，键为 `sancan-table-v1`；刷新保留数据，不会跨设备同步。删除该键可恢复初始菜单。

MSW 浏览器模式需要安全上下文。`localhost` / `127.0.0.1` 可直接使用；真机通过局域网访问时应提供 HTTPS 地址，普通 `http://局域网IP` 不支持 Service Worker。

成功响应为 `{ data: ... }`；失败返回对应 HTTP 状态和 `{ message: "..." }`。客户端统一处理超时、网络错误和服务端错误，失败时保留当前界面数据，可重试。

`POST /api/account/login` 接收 `{ username, password }`，返回 `{ token, profile }`。`GET /api/account` 读取当前资料，`PATCH /api/account` 接收 `{ nickname, avatar }`，`POST /api/account/logout` 使会话失效。读取菜单、菜谱和食材开放给访客，写请求使用 `Authorization: Bearer <token>`。Mock 会话及资料保存在浏览器中，正式后端应在服务器验证登录和写权限。

| 方法   | 路径                                     | 用途                                              |
| ------ | ---------------------------------------- | ------------------------------------------------- |
| GET    | `/api/dishes`                            | 菜单列表                                          |
| POST   | `/api/dishes`                            | 新建菜品                                          |
| PUT    | `/api/dishes/:id`                        | 更新菜品                                          |
| DELETE | `/api/dishes/:id`                        | 从菜单删除菜品                                    |
| GET    | `/api/menu`                              | 读取 `{ dishes, categories }`，分类按显示顺序排列 |
| PATCH  | `/api/menu/categories`                   | 更新分类，返回完整菜单                            |
| GET    | `/api/planner`                           | 获取 `plans` 和 `drafts`                          |
| PATCH  | `/api/planner/:date/:meal/draft`         | 增减份数，body 为 `{ dishId, delta: 1 或 -1 }`    |
| DELETE | `/api/planner/:date/:meal/draft`         | 清空当前餐袋草稿                                  |
| PUT    | `/api/planner/:date/:meal`               | 将餐袋保存为这餐的菜谱                            |
| DELETE | `/api/planner/:date/:meal/items/:dishId` | 从已保存菜谱中移除一道菜                          |

`:date` 为 `YYYY-MM-DD`，`:meal` 为 `breakfast`、`lunch` 或 `dinner`。菜品字段为 `id`、`name`、`category`、`price`（分）、`ingredients`（字符串数组）、`image`、`description`；菜谱快照额外包含 `qty`。保存菜谱时保留当时的图片、名称、价格和配料，之后编辑 / 删除菜单不改写历史记录。

分类更新请求包含 `{ type, name }`。`type` 支持 `add`、`rename`、`move`、`remove`。改名时传入 `target`，上下移动时传入 `offset`（`-1` 或 `1`）。删除时可传 `target` 接收原分类的菜品，默认移至「未分类」。

食材接口返回 `{ pantry, shopping }`。`pantry` 项包含 `name`、`category`，`shopping` 项包含 `name`、`checked`。

| 方法   | 路径                                | 请求内容                      |
| ------ | ----------------------------------- | ----------------------------- |
| GET    | `/api/ingredients`                  | 读取现有食材与清单            |
| PUT    | `/api/ingredients/pantry`           | `{ name, category, present }` |
| POST   | `/api/ingredients/shopping`         | `{ name }`                    |
| PATCH  | `/api/ingredients/shopping`         | `{ name, checked }`           |
| DELETE | `/api/ingredients/shopping`         | `{ name }`                    |
| DELETE | `/api/ingredients/shopping/pending` | 清空待买食材                  |
| POST   | `/api/ingredients/shopping/import`  | `{ date, meal, selected? }`   |

导入时 `meal` 可传 `all` 查询全天，`selected` 可传食材名称数组。省略 `selected` 时导入范围内的全部缺少配料。导入额外返回 `importResult`，包含 `added`、`owned`、`listed` 和 `dishes` 数量。

连接真实后端时，将 `.env.example` 复制为 `.env.local`，设置：

```dotenv
VITE_USE_MOCK=false
VITE_API_BASE_URL=https://your-backend.example/api
```

保持响应契约一致即可复用页面和 store。`GET /planner` 当前返回全部记录，后端数据量增长后可按日期 / 月份增加查询接口。

## 示例图片

初始菜单中的图片是演示素材，可在菜单编辑界面替换为真实菜品照片；不会自动创建任何已点菜记录。图片保存为本地静态资源，来源为以下 Unsplash 图片：

- [餐碗示意](https://images.unsplash.com/photo-1547592180-85f173990554)
- [面食示意](https://images.unsplash.com/photo-1569718212165-3a8278d5f624)
- [蔬菜沙拉](https://images.unsplash.com/photo-1512621776951-a57141f2eefd)
- [三文鱼](https://images.unsplash.com/photo-1467003909585-2f8a72700288)
- [早餐示意](https://images.unsplash.com/photo-1525351484163-7529414344d8)
- [汤品示意](https://images.unsplash.com/photo-1547592166-23ac45744acd)
- [餐碗示意](https://images.unsplash.com/photo-1511690743698-d9d85f2fbf38)

参考：[Vant](https://vant-ui.github.io/vant/)、[Pinia store](https://pinia.vuejs.org/core-concepts/)、[MSW 浏览器集成](https://mswjs.io/docs/integrations/browser/)。
