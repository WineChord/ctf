# 从第一道题到独立比赛

把 CTF 学习拆成小步：先能处理文件和数据，再能解释一道题，随后独立解决新题，最后集中练一个方向。本路线按每周约 8～12 小时设计，前 28 周接触共同基础和主要方向，后 12 周深入一个方向。时间是安排练习的参考，**是否进入下一阶段，以能否独立通过自测为准**。

没有命令行经验，从[最初十四天](first-week.md)开始；熟悉 Linux 和 Python，先做基础自测；已经在刷题，直接进入对应练习章节。在[学习进度](progress.md)记下阶段、卡点和重做结果。

!!! info "练习入口与题目版本"

    picoCTF 的学习平台已迁到 [CyLab Security Academy](https://cylabacademy.org/learners.html)。历史题按题名在 Challenge Library 搜索，实例地址、权限和可用性以当前平台为准。各章优先链接官方课程与题目，不假定旧题地址一直可用。找不到历史题时，按同一技能选择课程中的替代练习。

## 先看整条路线

| 阶段 | 参考周次 | 主要练习 | 进入下一步的条件 |
| --- | --- | --- | --- |
| 0：开始练习 | 第 1 周 | 环境、第一题、目录与笔记 | 能运行脚本、保存附件并提交一次结果 |
| 1：共同基础 | 第 2～4 周 | Bandit、Linux、Python | 能独立处理文件、字节、连接和简单脚本 |
| 2：通用小题 | 第 5～6 周 | CyLab Beginner’s Guide | 完成 8～12 道小题，写过 3 个数据脚本 |
| 3：Web 入门 | 第 7～11 周 | PortSwigger 基础和部分进阶实验 | 能追踪输入，解释结果并重做 |
| 4：密码学入门 | 第 12～15 周 | CryptoHack 编码、XOR、数论与 RSA | 能写出关系，验证参数和脚本 |
| 5：取证与 Misc | 第 16～18 周 | 文件、元数据、流量、原创样本 | 能提取可验证的证据 |
| 6：逆向入门 | 第 19～22 周 | 源码题、Computing 101、二进制 | 能恢复检查逻辑并用运行验证 |
| 7：Pwn 入门 | 第 23～26 周 | 内存与 ROP Emporium 前四题 | 能解释内存与调用，调试简单题 |
| 8：综合比赛 | 第 27～28 周 | 2 小时与 4 小时模拟、正式比赛 | 能选题、记录证据、复盘补题 |
| 9：一个主攻方向 | 第 29～40 周 | 专项新题、变体与比赛 | 能分析未标明题型的问题 |

阶段难度会有起伏。某道图像题可能比初级 Web 题难，某道汇编题也可能比前面的 RSA 小题简单。题库分值只用于记录，不能跨平台直接比较水平。

## 阶段 0：让第一道题跑起来

**目标**：能下载文件、打开终端、运行 Python、保存观察。初期可以使用平台提供的终端。

1. 注册 [pwn.college](https://pwn.college/) 和 [CyLab](https://cylabacademy.org/learners.html)。
2. 完成 pwn.college 的 Start Here，学会启动、重启和提交挑战。
3. 创建每题独立目录，保留原始附件、工作副本、脚本和笔记。
4. 运行一个读取文件的 Python 脚本。
5. 完成 Bandit 第一次登录或 CyLab 入门路径第一题。

详细步骤见[最初十四天](first-week.md)，工具选择见[工具与工作台](tooling.md)。Pwn 和逆向涉及 Linux 二进制时，再准备匹配架构的 Linux 环境。Mac 上的浏览器、Python 和文件分析可以作为初期工作台。

**自测**：从原始文件重新完成第一题，解释每条命令。失败时先区分下载、连接、权限和程序用法。

## 阶段 1：共同基础

[Linux 练习路线](../fundamentals/linux.md)按 Bandit 关卡分组，讲清先学什么、如何验证。“0→1”表示从 bandit0 找到 bandit1 的密码。

| 次序 | 关卡范围 | 能力 |
| --- | --- | --- |
| 1 | 登录 Level 0，完成 0→1 至 3→4 | 目录、文件、特殊名称与隐藏文件 |
| 2 | 4→5 至 6→7 | 文件类型、大小、所有者与权限 |
| 3 | 7→8 至 11→12 | 搜索、去重、字符串、编码 |
| 4 | 12→13 | 根据文件类型逐层解包 |
| 5 | 13→14 至 16→17 | SSH 密钥、端口、TLS 与交互 |
| 6 | 17→18 至 23→24 | 文件比较、程序行为、权限与脚本 |
| 7 | 24→25 至 32→33 | 自动化、Shell、Git 与综合练习 |

基础目标做到 23→24；后面的 Shell 与 Git 推荐继续完成。命令行不熟悉时，用 [Linux Luminarium](https://pwn.college/linux-luminarium/) 补对应模块，再回到 Bandit 自测。

完成 [Python 解题工作台](../fundamentals/python.md)，掌握文本与字节、文件读写、Hex、Base64、整数、XOR、JSON 和输出验证。概念见[字节、编码与端序](../fundamentals/bytes-encoding.md)。

**自测**：找隐藏文件；定位符合条件的文件；找只出现一次的文本行；识别文件类型；解码 Base64；逐层解包；连接指定题目服务；编写字节转换脚本。能不看旧笔记完成，才算基础稳定。

## 阶段 2：通用小题 { #stage-general }

进入 CyLab 的 **Beginner’s Guide to the Challenge Library**。这条官方路径覆盖多个方向，以 General Skills 为主。先完成最容易的题，再选择相同技能的新题。

| 次序 | 可搜索的历史题名 | 目的 |
| --- | --- | --- |
| 1 | Obedient Cat | 下载、保存并读取文件 |
| 2 | First Grep | 从文本中定位目标 |
| 3 | Tab, Tab, Attack | 目录导航与补全 |
| 4 | Wave a flag | 执行权限和帮助参数 |
| 5 | Python Wrangling | 阅读脚本用法并运行 |
| 6 | 2Warm | 进制转换 |
| 7 | Let's Warm Up | 十六进制与字符 |
| 8 | what's a netcat? | 连接题目服务 |
| 9 | Nice netcat... | 转换通信数据 |

目录缺少某题时，选择同技能的官方入门题。远端服务使用当前题面给出的地址和端口，不必寻找失效旧实例。

**验收**：完成 8～12 道小题，其中至少 3 道自己写脚本；解释编码、加密和哈希的区别；关闭笔记重做至少 3 道。方法见[题解与复习](review.md)。

## 阶段 3：Web

先读[网络与 HTTP](../fundamentals/network.md)，学会查看请求响应、修改一个字段并对照结果。随后按 [Web 连续题单](../web/practice.md)推进。输入如何进入危险操作，见[从请求到数据流](../web/data-flow.md)。

1. 路径遍历与访问控制：直接观察输入和权限。
2. 认证、SSRF、上传和命令注入：追踪身份、请求发起方和后端处理。
3. SQL：先基础查询，再 UNION，最后响应、错误和时间型盲注。
4. XSS：分别学习反射、存储和前端 DOM 数据流。

Apprentice 是基础实验，题单中的部分 SQL 实验属于 Practitioner，需要更多推导和脚本。

**验收**：从已做实验抽 5 道重建环境，至少 3 道不看笔记完成。解释输入位置、处理过程、信任条件和修复；自己写过一个自动化脚本。这个阶段后期可以偶尔参加初学者比赛。

## 阶段 4：密码学

按照[密码学连续题单](../crypto/practice.md)推进：Introduction 的 10 道编码与 XOR 题；Encoding Challenge 与 Lemur XOR；Modular Arithmetic 前 5 题；RSA Starter 前 6 题；Factoring、Monoprime、Manyprime、Salty、Modulus Inutilis。

原理不清楚时，对照[从字节到密码关系](../crypto/foundations.md)的小数字示例。AES、Diffie–Hellman 和更多数论题放到专项阶段。

**验收**：独立处理字节与整数转换、单字节 XOR、模逆元与基础 RSA；写出已知量、未知量、关系和安全条件；检验方法的计算量。

## 阶段 5：取证与 Misc

按[数字取证练习](../forensics/practice.md)从字符串、元数据、文件嵌套、通信流进入图像字段和异常通信。历史题不可用时，使用原创本地样本。

保持分析顺序：保存副本，识别实际类型，看字节和字符串，查看元数据，再根据证据使用专项工具。[Misc 小练习](../misc/practice.md)练陌生格式、转换链、约束与自动化。

**验收**：解释扩展名与真实格式；定位抓包中的通信；按格式说明修复字段；脚本处理重复数据；至少两种证据确认结果。

## 阶段 6：逆向

从[逆向练习路线](../reverse/practice.md)开始：先做 vault-door-training、vault-door-1、vault-door-3、vault-door-4 的源码逻辑，再用 Computing 101 学寄存器、内存、控制流和调用，随后分析简单二进制，调试验证并恢复输入。

[汇编与调试](../reverse/assembly.md)把代码、指令和状态连接起来。旧 Assembly Crash Course 已归档，使用当前 Computing 101。

**验收**：找到输入与判断，解释接受或拒绝的原因，恢复有效输入并运行验证。反编译器伪代码是线索，关键结论需要核对。

## 阶段 7：Pwn

先检查数组、指针、对象边界、寄存器、栈、调用和二进制交互。缺哪个就补哪个，配套读[内存与保护](../pwn/memory.md)。

[Pwn 连续题单](../pwn/practice.md)从教学环境的基础内存问题开始，再依次完成 ret2win、split、callme、write4，学习返回位置、函数参数、连续调用和向内存写入数据。

先用同一种架构。偏移、地址和保护由当前二进制确定。**验收**：解释每一步，独立确定偏移，调试失败；脚本处理交互，区分本地与远端环境。

## 阶段 8：综合训练

按[从练习到比赛](competition.md)做两次模拟：2 小时选 6 道简单题，覆盖通用、Web、密码、取证和逆向，目标是完成 3 道；4 小时选 8～10 道，以熟悉方向为主，加 1～2 道稍难题。

可以查概念和文档，先不看题解。赛后区分观察、知识、实现和环境卡点，补两道题。正式比赛从 CTFtime 选择在线、解题型、资格适合且欢迎初学者的赛事。

**验收**：自主选题、分配时间，知道何时切换；对未完成题写事实和下一次验证；独立复现完成题。

## 阶段 9：集中练一个方向 { #stage-specialty }

约 70% 时间练主方向，20% 练辅助方向，10% 维护其他基础和比赛。下列是 12 周参考安排，详细题单在各章。

| 周次 | Web | 密码学 | 逆向 | Pwn |
| --- | --- | --- | --- | --- |
| 29～30 | 路径遍历变体 | 模运算剩余基础 | 汇编与调试补缺 | badchars、fluff |
| 31～32 | SQL 剩余实验 | AES 内部结构 | 程序逆向基础 | pivot、ret2csu |
| 33～34 | 认证与访问控制 | 分组模式错误 | 逆向较难版本 | Program Security 与 ROP |
| 35～36 | SSRF、上传、命令注入 | 流模式与密钥流 | 5 道简单 Crackme | 程序利用与新专题 |
| 37～38 | 两个新专题 | DH Starter 与参数 | 5 道算法变换题 | 格式化字符串或堆基础 |
| 39～40 | 未标明漏洞的实验与比赛 | 综合密码题与比赛 | 陌生二进制与比赛 | 比赛题复现 |

推荐组合：Web 与取证；密码学与 Python；逆向与 Pwn。选最愿意继续追问的方向。Pwn 的新专题可能需要更长时间，按能力继续。

## 每周怎样安排

| 时段 | 时长 | 任务 |
| --- | --- | --- |
| 第一次 | 2 小时 | 小主题与最基础实验 |
| 第二次 | 2 小时 | 同主题新题，减少提示 |
| 第三次 | 2 小时 | 变体与自己的脚本 |
| 第四次 | 3 小时 | 连续练习或模拟赛 |
| 复习 | 1 小时 | 关闭笔记重做，安排补缺 |

时间少时减小题量，保持顺序。基础题卡住约 60～90 分钟可取提示；中等题仍有新证据，可以继续。重复尝试没有新观察时，回到原理与对照实验。

## 记录掌握程度

一次提交成功说明满足了该题目标。区分独立完成、提示完成、题解复现、独立重做。每阶段抽几题关闭笔记再做一次，输入或环境变化后检查方法是否成立。

下一步打开[最初十四天](first-week.md)，或在[学习进度](progress.md)选择当前阶段。[共同基础地图](../fundamentals/index.md)和各方向知识地图保留，出现缺口时再查。

## Reference

- [CyLab · Learners](https://cylabacademy.org/learners.html)：当前官方路径与环境。
- [picoCTF 官方迁移说明](https://picoctf.org/)：平台与历史账号迁移。
- [OverTheWire · Bandit](https://overthewire.org/wargames/bandit/)：命令行关卡。
- [pwn.college · Dojos](https://pwn.college/dojos)：当前课程顺序。
- [PortSwigger · Server-side vulnerabilities](https://portswigger.net/web-security/learning-paths/server-side-vulnerabilities-apprentice)：服务端实验。
- [CryptoHack · Introduction](https://cryptohack.org/courses/intro/)：连续练习。
- [ROP Emporium](https://ropemporium.com/)：ROP 练习。
- [CTF Wiki](https://ctf-wiki.org/)：各方向原理参考。
