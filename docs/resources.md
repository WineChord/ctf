# 学习与比赛资源

每个平台承担一个明确任务。先按[学习路线](guide/roadmap.md)选择当前阶段的主平台；遇到知识缺口再查官方文档；完成后用未做过的题检验。资源更新时间与题目实例不同，具体可用性以平台当前页面为准。

## 按阶段选择平台

| 平台 | 适合练什么 | 如何开始 | 配套题单 |
| --- | --- | --- | --- |
| [OverTheWire Bandit](https://overthewire.org/wargames/bandit/) | Linux、SSH、文本、Shell 与 Git | 从官方 Level 0 登录，按关卡推进 | [Linux](fundamentals/linux.md) |
| [pwn.college](https://pwn.college/) | 计算机基础、逆向与程序安全 | Start Here，随后补 Linux 或 Computing 101 | [逆向](reverse/practice.md)、[Pwn](pwn/practice.md) |
| [CyLab Security Academy](https://cylabacademy.org/learners.html) | 各方向入门小题 | Beginner’s Guide to the Challenge Library | [通用小题](guide/roadmap.md#stage-general) |
| [PortSwigger Academy](https://portswigger.net/web-security/getting-started) | Web 原理与连续实验 | 基础路径，再进入专题的进阶实验 | [Web](web/practice.md) |
| [CryptoHack](https://cryptohack.org/courses/intro/) | 编码、数论、RSA 与密码协议 | Introduction，再学模运算和公钥 | [密码学](crypto/practice.md) |
| [ROP Emporium](https://ropemporium.com/) | 返回导向编程 | ret2win、split、callme、write4 | [Pwn](pwn/practice.md) |
| [CTFtime](https://ctftime.org/event/list/upcoming) | 正式比赛与赛后资料 | 查看赛事形式、时间、资格与规则 | [比赛训练](guide/competition.md) |

pwn.college、CyLab、CryptoHack 和 PortSwigger 提供可用于基础路线的免费学习材料。不需要先购买认证课程；选择付费补充内容时，确认当前套餐和题库权限。

### picoCTF 的当前入口

picoCTF 官方已将学习平台迁到 CyLab Security Academy。官方说明，2026 年 5 月 8 日之前创建的账号可以沿用登录，历史进度保留。当前题库入口是 [Challenge Library](https://learn.cylabacademy.org/library)，学习路径说明在[学习者页面](https://cylabacademy.org/learners.html)。

历史题按名字搜索。旧题解中的域名、端口、文件链接和分值可能已经变化，实际练习采用当前题面的连接信息。某道旧题不可用时，选择同技能的新题或[原创本地样本](forensics/practice.md)，继续原有学习顺序。

### 需要更多引导时

- [TryHackMe 免费练习](https://tryhackme.com/free-rooms)：按主题与难度筛选。免费房间可以入门，完整路径的部分内容需要订阅。
- [CTFshow](https://ctf.show/)：可补充中文环境中的 Web 与代码阅读题，权限说明看[官方 FAQ](https://ctf.show/faq)。
- [Crackmes.one](https://crackmes.one/)：逆向专项时按环境、架构和难度选题，先从 Difficulty 1 开始。[分级说明](https://crackmes.one/upload/crackmerules)说明各级常见能力。

## 知识与原始规范

| 当前知识缺口 | 优先资料 |
| --- | --- |
| CTF 各方向结构与专题 | [CTF Wiki](https://ctf-wiki.org/) |
| HTTP 方法、状态码与字段 | [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) |
| 浏览器同源与跨源行为 | [MDN 同源策略](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy) |
| 服务端授权与安全实现 | [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/) |
| Web 测试方法 | [OWASP Web Security Testing Guide](https://owasp.org/www-project-web-security-testing-guide/) |
| 软件弱点分类 | [MITRE CWE](https://cwe.mitre.org/) |
| Linux 文件、进程与接口 | [Linux man-pages](https://man7.org/linux/man-pages/) |
| Python 字节、文件、JSON、压缩 | [Python 标准库](https://docs.python.org/3/library/) |
| 互联网协议规范 | [RFC Editor](https://www.rfc-editor.org/) |

CTF Wiki 适合按具体问题查阅。先完成入门练习，再把新问题连接到专题；不同年代的编译器、运行库和协议条件需要分别核对。本网站用独立组织的教学示例解释通用原理，外部资料作为进一步阅读入口。

## 工具文档

| 工具 | 文档 | 何时使用 |
| --- | --- | --- |
| Wireshark | [官方用户指南](https://www.wireshark.org/docs/wsug_html_chunked/) | 流量与通信流分析 |
| Ghidra | [官方项目](https://ghidra-sre.org/) | 静态分析与反编译 |
| GDB | [官方文档](https://sourceware.org/gdb/documentation/) | 运行时调试 |
| pwndbg | [官方文档](https://pwndbg.re/) | 寄存器、内存与堆辅助视图 |
| pwntools | [官方文档](https://docs.pwntools.com/) | 程序与题目服务交互 |
| Volatility 3 | [官方文档](https://volatility3.readthedocs.io/) | 进入内存取证专题之后 |
| SageMath | [官方文档](https://doc.sagemath.org/) | 进入代数与较复杂数论之后 |
| CyberChef | [官方项目](https://gchq.github.io/CyberChef/) | 查看数据转换，记录精确步骤 |

安装顺序与架构问题见[工具与工作台](guide/tooling.md)。先学输入、输出和结果含义，再学习大量参数。

## 怎样使用题解

1. 独立观察并验证一个猜测。
2. 先看一条提示或关键观察，再回到题目。
3. 阅读完整题解时核对环境、证据和成立条件。
4. 关闭题解，从原始附件重新做。
5. 改变一个输入或条件，检查方法是否仍然成立。
6. 把新认识记到对应专题和[复盘模板](writeups/template.md)。

pwn.college 的挑战用于课程教学，官方希望不要公开完整解答、解题视频或直播。个人完整过程保存在私有学习记录中；公开分享原创概念示例时也要遵守平台规则。

## 资料选择与长期复习

优先选择原始规范、课程作者说明、有环境与证据的题解。只有结果或命令的速记材料可以提示方向，但需要自己验证。某个方法与当前环境不符时，检查版本、输入、保护和协议，记录差异。

每天的进度可以记在[学习进度](guide/progress.md)，提示与重做的安排见[题解与复习](guide/review.md)。
