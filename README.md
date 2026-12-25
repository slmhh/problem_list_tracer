# 题单追踪 · Codeforces 第一版

双击 `index.html` 即可使用，也可以将根目录的 HTML、CSS 和三个 JS 文件一起放到 GitHub Pages。页面使用原生 JavaScript，无需安装依赖、配置密钥或运行后端。单文件发行版为 `CF-Tracker.html`。

## 使用

1. 输入 Codeforces 用户名，点击「同步进度」。每次按 1,000 条分页读取公开提交，请求间隔至少 2.2 秒。若中途失败，保留原账号和上次完整结果。
2. 如果浏览器无法跨域访问，点「导入提交记录」，填写用户名，打开官方接口。将完整 JSON 文件选入或粘贴后确认。仅使用完整的 user.status 响应，单页响应会低估进度。
3. 日历默认显示题目平均难度，记录进度后用颜色表示每天的完成比例。点击日期筛出当日题目。点击状态切换手动通过，官方确认的通过无法手动取消。点标题切换题单，右上角说明中可以切回访客或删除自定义题单。
4. 导入自定义题单时每行写一个题号或题目链接，例如 CF4A、GYM105712E、https://codeforces.com/contest/687/problem/A 。同一道题跨题单复用状态。自定义题单只存题号，不补全难度、日期和题解。

手动记录按账号隔离，访客标记留在访客档案。站点只把查询的用户名发送给 Codeforces，不保存源码、密码或 Cookie。进度和自定义题单通过 localStorage 存在当前浏览器。换设备、清除站点数据或更换访问地址后可能不可用，尤其是不同的本地 HTML 文件。建议固定使用同一个入口。

## 数据来源

预设为 [Yawn-Sean / Daily_CF_Problems](https://github.com/Yawn-Sean/Daily_CF_Problems/tree/7cee334dd9bc364b9a15efe6939c5c9c495695e4)，保留出处、原题与原仓库题解链接。快照覆盖 2024-02-26 至 2026-12-25。按题目网址的比赛编号和题号匹配，覆盖普通题库和 Gym。以原仓库标注的难度为准，Gym 为估计值。

- 本次快照从 21 份算法分类文件提取得到，用 35 个月的目录树核对出题日和题解路径，对缺项、显示题号与 URL 冲突等情况回查每日表。没有收录个人提交、题面或题解正文。
- 884 个出题日共 1,767 条记录。2026-05-25 和 2026-05-26 的原表都链接到 GYM105873G，两个日期分别保留，汇总计为一题。共 1,766 道唯一题，其中普通题 971 道，Gym 795 道。
- [Codeforces user.status](https://codeforces.com/apiHelp/methods#user.status) 只读取公开记录，只有 OK 判为通过。Gym 没有可见记录时显示待确认。题单按出题日期统计，不表示在当天通过。手动记录可撤销。

## 更新题单与测试

预设为离线快照，打开网站不会自动下载新题。维护者可用 Node.js 22 及本地上游仓库更新。以下命令在项目根目录执行，第二行的路径指向已下载的上游仓库。

```sh
git clone --depth=1 https://github.com/Yawn-Sean/Daily_CF_Problems.git ../Daily_CF_Problems
node tools/import.mjs ../Daily_CF_Problems
node --test tests/*.test.js
node tools/bundle.mjs
```

已有上游仓库时，先更新该仓库再从第二行开始。更新工具逐日读取 problems.md，再从 categories 关联算法标签及题解，生成 daily.js。没有题解文件则显示空位。重新生成快照后核对数量与异常提示，再发布网站。

脚本分工为 core.js 负责规范化与同步逻辑，app.js 负责界面和本机存储，daily.js 保存预设，tools/bundle.mjs 将这些文件和样式合并成单文件。测试使用 Node 内置测试库、模拟提交和简化的页面对象，未覆盖真实浏览器渲染或外网连通性。
