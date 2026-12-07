# 一步一步学会 CTF

从第一道题开始，把文件、请求、代码和数学关系变成可验证的线索。这里有连续练习路线、具体题单、原理讲解和重做自测，帮助你逐渐独立解决陌生问题。

<div class="ctf-home-intro" markdown="1">

**今天就可以开始**

第一次接触命令行，打开[最初十四天](guide/first-week.md)，完成第一道题。已有编程基础，先看[学习路线](guide/roadmap.md)的自测，再从适合自己的阶段继续。

[开始第一道题](guide/first-week.md){ .md-button .md-button--primary }
[查看完整路线](guide/roadmap.md){ .md-button }
[记录学习进度](guide/progress.md){ .md-button }

</div>

## 三种阅读方式

<div class="grid cards" markdown="1">

- **按路线练习**

    从环境和通用小题出发，依次接触 Web、密码、取证、逆向与 Pwn。每阶段都有先修、题单和验收条件。

    [从第一道题到独立比赛](guide/roadmap.md)

- **按问题查原理**

    遇到字节、HTTP、模逆元、汇编和内存等概念时，用小样本解释清楚，再回到题目验证。

    [共同基础与阅读顺序](fundamentals/index.md)

- **练习、重做与复盘**

    记录提示用到了哪一步，关闭题解重新完成，把一次成功变成能迁移的能力。

    [题解与复习](guide/review.md) · [从练习到比赛](guide/competition.md)

</div>

## 选择一个方向

<div class="grid cards" markdown="1">

- **Web 安全**

    追踪请求、身份、权限与数据处理。从可直接观察的基础实验进入 SQL、XSS 和更多专题。

    [连续题单](web/practice.md) · [数据流原理](web/data-flow.md) · [知识地图](web/index.md)

- **密码学**

    从编码和 XOR 开始，逐步理解数论、RSA、对称密码和协议中的错误使用。

    [连续题单](crypto/practice.md) · [小数字原理讲解](crypto/foundations.md) · [知识地图](crypto/index.md)

- **数字取证**

    分析文件、元数据和网络通信。每个推断都有证据，每次修改都有格式依据。

    [练习与原创样本](forensics/practice.md) · [知识地图](forensics/index.md)

- **逆向工程**

    从源码检查到机器指令，恢复程序逻辑，用调试和运行检验结论。

    [练习路线](reverse/practice.md) · [汇编与调试](reverse/assembly.md) · [知识地图](reverse/index.md)

- **Pwn**

    理解对象边界、内存布局和调用约定，逐步完成基础程序利用与 ROP 练习。

    [连续题单](pwn/practice.md) · [内存与保护](pwn/memory.md) · [知识地图](pwn/index.md)

- **Misc**

    面对陌生格式和数据，先拆成小问题，再用转换、约束和自动化逐步验证。

    [原创小练习](misc/practice.md) · [知识地图](misc/index.md)

</div>

## 建立自己的工作方法

| 当前问题 | 推荐入口 |
| --- | --- |
| 不熟悉终端和文件操作 | [Linux 练习路线](fundamentals/linux.md) |
| 想把手工处理写成脚本 | [Python 解题工作台](fundamentals/python.md) |
| 不清楚浏览器和服务端分别看到了什么 | [网络与 HTTP](fundamentals/network.md) |
| 卡住时不知道是否看提示 | [题解与复习](guide/review.md) |
| 需要工具、环境与版本说明 | [工具与工作台](guide/tooling.md) |
| 想整理可复现的解题记录 | [Writeup 模板](writeups/template.md) |
| 想查课程和官方资料 | [学习与比赛资源](resources.md) |

所有动态练习使用赛事、靶场或自己的实验环境。范围和操作约定见[实验安全](guide/lab-safety.md)。内容更新见[更新日志](changelog.md)。
