# 本地 Web 应用

## 本地启动

准备 Deno 2.8 和 PostgreSQL 16。从仓库根目录运行以下命令。

```sh
cp -n .env.local.example .env.local
docker compose up -d --wait postgres
deno task build
deno task start
```

打开 <http://127.0.0.1:8001/>。应用启动时自动执行迁移并创建测试账号。已有 PostgreSQL 时，可把 `DATABASE_URL` 指向本机专用数据库，跳过 Compose 命令。

| 测试账号 | 密码 |
| --- | --- |
| `driver` | `driver-local` |
| `finance` | `finance-local` |
| `driver2` | `driver2-local` |

在 `.env.local` 设置 `APP_SEED_SECOND_DRIVER=1` 并重启后，可使用 `driver2` 登录。

## 模型配置

在 `.env.local` 填写以下变量，然后重启应用。

| 变量 | 用途 |
| --- | --- |
| `LLM_BASE_URL` | OpenAI 兼容接口基址，通常以 `/v1` 结尾 |
| `LLM_API_KEY` | 模型服务密钥 |
| `LLM_TEXT_MODEL` | 文本模型名 |
| `LLM_VISION_MODEL` | 支持图片输入的模型名 |

登录后打开「识别验证」，可输入文字或选择[合成样例](examples/parking-receipt-test.jpg)验证图片识别。模型缺少配置或调用失败时，识别接口返回 `{ "result": null }`。

## 开发与检查

`frontend/src/` 是 React 前端，`local/server.ts` 是本地服务入口，`local/migrations/` 存放数据库迁移。浏览器可通过 `frontend/src/api.ts` 调用登录、附件和识别接口。

```sh
deno task check
deno task build
deno test --allow-env backend/model_test.ts
```

代码协作约定见 [AGENTS.md](AGENTS.md)。
