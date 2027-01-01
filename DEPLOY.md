# Windows 与 Vercel 部署

1. 解压，保留旧版。在 InvestPilot 文件夹内打开 Anaconda Prompt，运行 python local.py。先直接回车两次验证公开模式，再停止重启并按提示输入两把密钥。不要把任何密钥写进文件。
2. 在 https://github.com/new 创建独立仓库，建议先选 Private。选择 uploading an existing file，把 InvestPilot 文件夹内的源码和文档拖入。保留 public 和 api 两级目录结构，根目录应直接看到 README.md 和 vercel.json。排除缓存、密钥和本机日志。若用 Git，可从压缩包根目录执行 git clone InvestPilot-V3.1.bundle restored 恢复本地仓库。
3. 在 https://vercel.com/new 从 GitHub 导入这个仓库。根目录选仓库根，框架 Other，无需前端构建，输出 public，保留 api/research.py。首次可无密钥部署，检查生产网址和 /api/research 的 JSON 响应。
4. 仅在许可允许托管时，把 FUYAO_API_KEY、DEEPSEEK_API_KEY 及 REVIEW_CODE 配置在 Vercel 项目的 Production 环境变量中并重新部署。用 python -c "import secrets; print(secrets.token_urlsafe(24))" 本地生成独立访问码。仅此码可在网页输入，不要用 API Key 作访问码。勿将访问码公开或录屏。服务未配置时使用公开模式。
5. 无痕窗口打开生产地址，确认无需登录可执行公开案例。若要评审联网功能，按数据授权限制单独提供临时访问码，评审结束后撤销。设置供应商预算上限。私有仓库需授予评审读取权限，或按提交规则提供经脱敏且可访问的独立仓库。
6. 使用 Verification.md 复测。若线上接口受网络或权限限制，保留公开演示链接，说明联网能力仅在本地确认的范围。

参考 https://vercel.com/docs/git 和 https://vercel.com/docs/functions/runtimes/python

## 从 V2.1 升级

先解压到新目录，用 python local.py 在 8767 端口试运行。线上稳定版无需停机。建议在现有 GitHub 仓库从 main 建立 v3-test 分支，上传 InvestPilot 目录内部文件，确认没有增加额外父目录。Preview 如未设置环境变量，只能测试公开模式。确认后再决定是否合并到 main。仅在自己信任的部署中使用密钥，勿上传 .env、密钥、缓存和离线 bundle。回退可还原合并提交。勿将预览地址当作免登录正式链接。
