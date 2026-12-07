# 逆向练习路线：从源码检查到二进制恢复

先用源码题理解输入如何进入比较，再进入机器层课程，最后用 Ghidra 与 GDB 分析简单二进制。每一步都用小样本连接观察与结论，平台题解的公开分享遵守各自规则。

!!! info "核对日期与练习边界"

    平台目录在 2026-12-07 核对。picoCTF 已迁到 CyLab Security Academy，入口是 [Learners](https://cylabacademy.org/learners.html) 与 [Challenge Library](https://learn.cylabacademy.org/library)；历史题按题名搜索，旧地址和在线状态以 Library 当前结果为准。pwn.college 的挑战用于课程评分，平台请求不要公开完整题解、通关视频或直播；本页只给路线、方法和原创样本，不记录具体通关过程或 flag。

## 1. 先修与边界

| 自测 | 达标表现 |
| --- | --- |
| 读 C 程序 | 能解释数组、字符串、指针、函数参数和返回值 |
| 编译与运行 | 能用 `cc -g -O0` 生成带符号程序，能读退出码 |
| 进制与字节 | 能在十进制、十六进制、八进制、ASCII 和字节之间转换 |
| Python | 能写循环、函数、`bytes` 与 `str` 转换，能加断言 |
| 调试 | 知道断点、单步、寄存器、内存查看和调用栈 |
| 安全边界 | 只分析自己的程序、CTF 靶场或明确授权的样本 |

源码题不要求汇编；进入二进制前，至少要能读懂 x86-64 的寄存器、`cmp`、条件跳转、`call` 和栈的基本作用。缺哪项就补哪项：[Python 解题工作台](../fundamentals/python.md)、[字节、编码与端序](../fundamentals/bytes-encoding.md)、[工具与工作台](../guide/tooling.md)。

!!! warning "不要越过授权边界"

    只分析自己编译的程序、比赛或靶场提供的附件，以及明确允许学习的 crackme。不要分析未授权的商业软件，不要绕过许可证、DRM 或访问控制。来源不明的二进制先在隔离虚拟机中做静态观察，不要直接在日常主机运行；环境隔离见[实验安全](../guide/lab-safety.md)。

## 2. 源码、机器码、反汇编与伪代码

四层回答的问题不同。

```text
C/C++ 源码 → 编译器、汇编器、链接器 → 机器码 → 反汇编器 → 汇编文本
                                             ↘ 反编译器 → 伪代码
```

Java 是另一种情况：源码先编译成字节码，由 JVM（Java 虚拟机）执行；`vault-door` 系列是 Java 源码题，练的是源码数据流，不是 x86 机器码。

| 表示 | 是什么 | 能回答 | 不能直接回答 |
| --- | --- | --- | --- |
| 源码 | 人写的高层文本 | 原始变量名、类型、控制结构、注释 | 编译后是否保留这些结构 |
| 机器码 | CPU 执行的字节或字 | 指令编码、分支结构、可执行语义 | 原始类型、变量名、函数边界 |
| 反汇编 | 把机器码解码成助记符 | 指令地址、分支目标、直接调用关系 | 高层数据类型和程序意图 |
| 伪代码 | 反编译器恢复的 C 风格文本 | 快速浏览数据流和条件 | 它是不是原始源码 |

例如源码中的 `if (input[0] == 'p')`，在反汇编中可能表现为 `cmp BYTE PTR [rdi], 0x70` 后接条件跳转；在 Ghidra 伪代码中可能写成 `if (*(char *)param_1 != 0x70)`。`param_1`、`undefined8` 一类名字是工具推断，不是原始事实。关键结论要回到 Listing、原始字节或运行时状态验证。

## 3. 源码题：vault-door 四关

`vault-door-training`、`vault-door-1`、`vault-door-3`、`vault-door-4` 是 picoCTF 2019 的历史源码题。当前在 CyLab 的 Challenge Library 按题名搜索；本页不绑定旧题号，也不保证四题同时在线。四题都先读 `main` 的输入处理，再读 `checkPassword`，最后写下“输入经过什么变换，在哪里与什么比较”。

| 题名 | 给定材料 | 核心 | 产出 |
| --- | --- | --- | --- |
| `vault-door-training` | Java 源码 | `equals` 直接比较字面量 | 找到源码中的真值，补回外层包装 |
| `vault-door-1` | Java 源码 | 32 个 `charAt(i)` 条件，下标乱序 | 按 index 重建 32 字符数组 |
| `vault-door-3` | Java 源码 | 四段循环把字符写入 `buffer` | 求出置换的逆映射 |
| `vault-door-4` | Java 源码 | 十进制、十六进制、八进制和字符字面量 | 逐项转成 ASCII 字符 |

### 3.1 `vault-door-training`：先分清包装与真值

`main` 从用户输入中去掉 `picoCTF{` 前缀和最后的 `}`，再把中间部分交给 `checkPassword`。`checkPassword` 用 `equals` 与一个字面量比较，因此源码里的字符串是内部密码，提交时才需要补回包装。这里的关键是：**先确认比较发生在哪一层**，不要拿完整输入去和内部字符串直接比较。

### 3.2 `vault-door-1`：按 index 而不是按出现顺序

`checkPassword` 先检查长度为 32，然后是一长串 `password.charAt(i) == 'x'`。这些条件在源码中故意打乱顺序，但每个下标仍然只对应一个字符。正确做法是建立一个长度 32 的数组，按 `i` 把字符放到对应位置，最后检查 0 到 31 是否都有值。按源码出现顺序拼接会得到错误结果。

### 3.3 `vault-door-3`：四段循环的置换

`checkPassword` 先检查长度为 32，再用四段循环把 `password` 的字符写到 `buffer`，最后比较 `buffer` 与一个 32 字符目标串。把目标下标记为 `i`，来源下标如下：

| 目标下标 `i` | 来源 `password` 下标 |
| --- | --- |
| 0 到 7 | `i` |
| 8 到 15 | `23 - i` |
| 16、18、…、30 | `46 - i` |
| 17、19、…、31 | `i` |

四组恰好覆盖 0 到 31。下面的 Python 只使用自造样本，用来验证逆变换，不对应任何真实题目：

```python
def scramble(password: str) -> str:
    buffer = ["?"] * 32
    for i in range(8):
        buffer[i] = password[i]
    for i in range(8, 16):
        buffer[i] = password[23 - i]
    for i in range(16, 32, 2):
        buffer[i] = password[46 - i]
    for i in range(31, 16, -2):
        buffer[i] = password[i]
    return "".join(buffer)


def recover(target: str) -> str:
    password = ["?"] * 32
    for i in range(8):
        password[i] = target[i]
    for i in range(8, 16):
        password[23 - i] = target[i]
    for i in range(16, 32, 2):
        password[46 - i] = target[i]
    for i in range(31, 16, -2):
        password[i] = target[i]
    return "".join(password)


sample = "abcdefghijklmnopqrstuvwxyz012345"
assert len(sample) == 32
assert recover(scramble(sample)) == sample
print(recover(scramble(sample)))
```

先跑通这段自测，再把 `target` 换成题目给出的 32 字符目标串。不要把真实 flag 写进公开笔记。

### 3.4 `vault-door-4`：字面量的进制

`checkPassword` 把 `password.getBytes()` 与一个 32 项的 `byte` 数组逐项比较。数组里的字面量混合了四种写法：

| Java 写法 | 类型与进制 | 数值 |
| --- | --- | --- |
| `106` | 十进制整数 | 106 |
| `0x6e` | 十六进制整数 | 110 |
| `0142` | 八进制整数 | 98 |
| `'9'` | 字符字面量 | 57 |

Java 的 `byte` 是有符号 8 位，但这道题的值都在 ASCII 范围内，按无符号码点处理不会出错。逐项用 `chr()` 转字符并按数组顺序拼接即可；把 Java 的 `0142` 写成 Python 的 `0o142`，不要保留前导零。

## 4. 机器层：Computing 101

旧 Assembly Crash Course 已被官方归档，Computing 101 是当前路径。按 2026-12-07 的页面，Computing 101 有 13 个模块、132 个挑战；模块顺序如下，配额对应下方每周 4～6 小时的较慢入门安排，可按基础自测跳过已掌握部分。

| 组 | 模块 | 挑战数 | 12 周配额 |
| --- | --- | --- | --- |
| A 机器模型 | Your First Program、Computer Memory、The Stack、Nibbling on Numbers | 24 | 12 |
| B 观察工具 | Software Introspection、Output and Input | 23 | 12 |
| C 控制流 | Control Flow、Endian Escapades | 22 | 10 |
| D 栈与汇编 | Assembly Assortment、The Stack, Revisited | 20 | 10 |
| E 字符串 | Numbers as Strings | 24 | 10 |
| F 调试 | Debugging Refresher | 8 | 6 |
| G 可选 | Building a Web Server | 11 | 0 到 4 |

每周做 8 到 12 个新挑战，先完成 A 到 D，再进入 E 和 F。`Numbers as Strings` 有 24 个挑战，配额 10 个，分两周完成；`Building a Web Server` 更偏系统调用与网络，时间不够可以跳过。配额不是打卡指标；卡住时减少新题，增加一次不看笔记的复现。

每个模块的练法是：先读模块说明，自己写一小段汇编并运行；再用 `objdump -d -M intel` 或 GDB 看编译器生成的指令；最后把 `cmp`、`test` 和条件跳转翻译回高级语言条件。遇到 `jne`，要能回答“它在什么标志位下跳、跳去成功还是失败路径”。

!!! note "pwn.college 的记录方式"

    不公开当前关卡的完整题解、视频或直播，也不在公开页面罗列 flag。私有笔记可以记录命令、观察和失败原因；本页不列当前关卡名和编号，因为它们会随课程更新，按模块页当前顺序进入即可。

## 5. Ghidra 定位比较与动态验证

Ghidra 是静态分析工具，负责把机器码变成可浏览的汇编和伪代码；GDB 是调试器，负责回答“这一次运行实际发生了什么”。两者要交替使用。

1. **记录样本**：运行 `file`、`sha256sum`、`readelf -h`，确认架构、位数、是否 PIE（位置无关可执行文件）、动态链接还是静态链接。
2. **导入与自动分析**：在 Ghidra 新建项目，导入二进制，使用默认分析器。先看 Symbol Tree 的 Imports，找 `scanf`、`fgets`、`read`、`strcmp`、`memcmp` 一类输入和比较函数。
3. **从字符串反查**：在 Defined Strings 中搜索提示语、错误信息和可疑常量，查看引用它的函数。字符串出现不等于被使用，必须沿交叉引用回到代码。
4. **在伪代码中找数据流**：找到读取输入的函数，把参数重命名为 `input`，把类型改成 `char *`；沿着赋值、循环和比较走到分支。看到 `strcmp` 时记住：返回 0 表示相等；看到 `memcmp` 时注意长度参数。
5. **回到 Listing 核对**：Ghidra 伪代码可能把条件写反或省略类型转换。找到真正的 `cmp`、`test` 和 `jne`、`je`，记下地址、操作数和分支方向。
6. **动态验证**：在 GDB 中用 `starti` 停下，`info proc mappings` 找加载基址；PIE 程序要用“Ghidra 地址减 image base（加载基址）再加运行时基址”换算断点，不能直接照抄静态地址。运行一个测试输入，在比较点查看寄存器、`x/s` 字符串和 `x/16bx` 字节，再用 `si` 或 `ni` 确认走了哪条分支。
7. **先易后难**：Program Security 的逆向模块把若干 crackme 标成 Easy 和 Hard。先做 Easy，记录“输入入口、比较点、成功分支”的基线；再做 Hard，比较两个版本的实际差异，仍按同一条数据流分析。不要预设 Hard 只是去掉符号；差异以当前题目页和二进制为准，也不要猜关卡名和编号。

??? tip "提示"

    输入从哪个函数进入？比较发生在寄存器、栈上的字节，还是 `strcmp`、`memcmp` 这类库函数？比较相等时程序走向成功还是失败分支？三个问题都能从静态地址和一次动态运行中得到证据。

在 pwn.college 的 SUID（以文件所有者权限运行）程序上，调试器可能让程序失去读 flag 的权限；调试用于理解逻辑，最终按题目要求直接运行。动态执行只在平台实例或隔离环境中进行。

## 6. 可选：Crackmes.one 的 1/2 级

Crackmes.one 是社区 crackme（分析输入验证逻辑的练习程序）集合，适合在完成 Program Security 的 Easy 版本之后加练。只选站点当前标注为 difficulty 1 或 2 的样本，并按架构选择，不要同时更换架构和工具。

| 你的环境 | 优先选择 | 先检查 |
| --- | --- | --- |
| Linux x86-64 | ELF x86-64 | `file`、`readelf -h` |
| Windows x86-64 | PE32+ | 隔离虚拟机、`file` |
| ARM 或 AArch64 | ELF ARM/AArch64 | 设备或模拟器、`file` |

优先选择便于实际运行和调试的架构。CTF 中 Linux 程序常用 ELF，Windows 程序常用 PE。Ghidra 可以在 macOS 上静态分析多种架构的 ELF 与 PE；运行和调试 Linux ELF 时才需要匹配架构的 Linux 环境。Apple Silicon 上的 x86-64 动态练习可以使用平台提供的 x86-64 环境或仿真。每个样本记录 SHA-256，先静态观察，再决定是否运行；不运行来源不明、要求关闭防护或带有可疑行为的样本。只做授权 crackme，不碰商业软件的许可证和 DRM（数字版权管理）。

## 7. 本地样本：检查与恢复

下面是一个原创教学程序，不对应任何平台题目。将代码保存为 `check.c`。它对每个输入字节先加 7，再与 `0x5a` 异或，最后与固定目标比较：

$$
c_i = (p_i + 7) \bmod 256 \oplus 0x5a
$$

```c
#include <stdio.h>
#include <string.h>

static const unsigned char target[] = {0x23, 0x36, 0x27, 0x6e,
                                       0x29, 0x32, 0x33, 0x72};

static int check(const char *input) {
    if (strlen(input) != sizeof target) {
        return 0;
    }
    for (size_t i = 0; i < sizeof target; ++i) {
        unsigned char mixed = (unsigned char)(input[i] + 7) ^ 0x5a;
        if (mixed != target[i]) {
            return 0;
        }
    }
    return 1;
}

int main(int argc, char **argv) {
    if (argc != 2 || !check(argv[1])) {
        return 1;
    }
    puts("access granted");
    return 0;
}
```

```bash
cc -Wall -Wextra -O0 -g check.c -o check
cc -Wall -Wextra -O2 -s check.c -o check-stripped
./check wrongkey; echo $?
./check 'rev-lab!'; echo $?
```

第一条 `./check wrongkey` 应返回 1；第二条应输出 `access granted` 并返回 0。恢复脚本只做逆变换：

```python
TARGET = bytes([0x23, 0x36, 0x27, 0x6e, 0x29, 0x32, 0x33, 0x72])


def recover(target: bytes) -> bytes:
    return bytes(((byte ^ 0x5a) - 7) & 0xFF for byte in target)


key = recover(TARGET)
assert key == b"rev-lab!"
print(key.decode("ascii"))
```

动态验证时，用带符号的 `check` 构建：

```text
gdb -q ./check
(gdb) break check
(gdb) run wrongkey
(gdb) next
(gdb) print input[0]
(gdb) x/8bx target
(gdb) continue
```

在 `check` 断点后连续 `next`，观察 `mixed` 与 `target[i]`；`x/8bx target` 显示期望字节。再把加法常量 7 改成 6，重新编译，旧密钥应失效；同步修改 Python 的逆变换，确认能恢复新密钥。这样测试的是理解，不是记忆。

## 8. 每周 4～6 小时的入门安排

从源码和汇编都不熟悉的起点学习，可以用下面 12 周安排；完整路线的周次按每周 8～12 小时参考，自测已通过的模块可以跳过。配额是建议的新挑战数，不含复现和笔记。某周中断时不跳阶段，先复现上一周的一个样本。

| 周 | 主线 | 新挑战配额 | 输出 |
| --- | --- | --- | --- |
| 1 | 四道 vault-door 源码题 + 置换自测 | 4 | 四题数据流图、一个可逆置换脚本 |
| 2 | Computing 101 的 A 组前三模块 | 10 | 寄存器、内存、栈的笔记 |
| 3 | A 组第四模块与 B 组 | 10 | 进制转换、反汇编观察 |
| 4 | C 组控制流与端序 | 10 | 条件跳转与端序笔记 |
| 5 | D 组汇编与栈重访 | 10 | 调用约定、栈帧图 |
| 6 | E 组字符串前半 | 10 | 字节与字符比较记录 |
| 7 | E 组后半与 F 组调试 | 10 | 一个断点验证案例 |
| 8 | Intro to Cybersecurity 逆向模块（第一组） | 10 | 静态工具流程 |
| 9 | 同模块（第二组） | 10 | 静态与动态交叉验证 |
| 10 | Program Security 逆向模块的 Easy 版本 | 8 | Ghidra 比较点记录 |
| 11 | 同模块的 Hard 版本 | 8 | 两个版本的差异与恢复流程 |
| 12 | 两道 1/2 级 crackme + 综合复现 | 3 | 一份独立分析报告 |

第 8、9 周做 Intro to Cybersecurity 的 Reverse Engineering 模块，第 10、11 周做 Program Security 的 Reverse Engineering 模块；都按当前模块顺序推进。

Intro to Cybersecurity 逆向模块共 39 个挑战，12 周配额 20 个；Program Security 逆向模块共 36 个，配额 16 个；余下按同一方法续做。完成标准不是“刷完多少题”，而是能对任意一个样本画出输入、变换、比较和成功分支，并用一次运行验证。

## 9. 完成入门后的专项

按完整路线第 29～40 周继续练新题：

| 周次 | 任务 | 自测 |
| --- | --- | --- |
| 29～30 | 补薄弱的汇编与调试模块 | 独立解释条件、参数和返回值 |
| 31～34 | Program Security 逆向模块，先基础后较难版本 | 对比真实差异，恢复输入并运行验证 |
| 35～36 | 选 5 道 Difficulty 1 的新 Crackme | 不依赖旧题解定位输入与比较 |
| 37～38 | 选 5 道 Difficulty 2 的算法变换题 | 写恢复脚本并代回检查 |
| 39～40 | 选 3～5 道比赛逆向题 | 完整复现，记录失效条件与补缺 |

## 10. 自测与记录

| 自测问题 | 达标表现 |
| --- | --- |
| 源码、机器码、反汇编、伪代码各是什么？ | 能各举一个证据和一个局限 |
| `vault-door-1` 的下标乱序怎样处理？ | 能按 index 重建数组并检查覆盖 |
| `vault-door-3` 的四段循环各写入哪些下标？ | 能写出映射表并证明逆变换 |
| `106`、`0x6e`、`0142`、`'9'` 分别是什么？ | 能说出进制、类型和数值 |
| PIE 程序怎样下断点？ | 能说明 image base 与运行时基址的换算 |
| 本地样本的变换怎样求逆？ | 能改常量、重编译并恢复新密钥 |

记录建议使用固定字段：

```text
样本与 SHA-256：
架构与保护：
输入入口：
比较点（静态地址）：
动态验证（寄存器/内存/分支）：
恢复逻辑：
失败与下一步：
```

常见失败包括：把 `vault-door-training` 的源码字面量直接当成完整输入；按源码出现顺序拼接 `charAt`；在 `vault-door-3` 中漏掉奇数下标；把 Java 的 `0142` 当成十进制；把 Ghidra 伪代码当成原始源码；在 PIE 程序上直接使用静态地址下断点；在主机上运行来源不明的 crackme；以及公开 pwn.college 的完整题解。

平台题名、数量、入口和可用性以当前官方页面为准；历史题找不到时，用同技能的当前练习替代。

## Reference

- [picoCTF 官方迁移说明](https://picoctf.org/)：picoCTF 迁移到 CyLab Security Academy 的入口与账号说明。
- [CyLab Security Academy · Learners](https://cylabacademy.org/learners.html)：当前学习路径、Challenge Library 与练习空间。
- [CyLab Security Academy · Challenge Library](https://learn.cylabacademy.org/library)：历史题与当前题的搜索入口。
- [pwn.college · The Rules](https://pwn.college/)：挑战用于课程评分，平台请求不要公开完整题解、通关视频或直播。
- [pwn.college · Dojos](https://pwn.college/dojos)：当前 dojo 顺序、模块和挑战数量。
- [pwn.college · Computing 101](https://pwn.college/computing-101/)：当前机器层课程与模块目录。
- [pwn.college · Intro to Cybersecurity 逆向模块](https://pwn.college/intro-to-cybersecurity/reverse-engineering/)：文件格式、函数帧、静态与动态工具。
- [pwn.college · Program Security 逆向模块](https://pwn.college/program-security/reverse-engineering/)：crackme、Easy/Hard 变体与工具说明。
- [pwn.college · Assembly Crash Course 归档](https://pwn.college/archive/assembly-crash-course)：旧课程归档状态。
- [Ghidra](https://ghidra-sre.org/)：官方项目、安装与使用文档入口。
- [GDB Documentation](https://sourceware.org/gdb/documentation/)：断点、单步、寄存器与内存查看。
- [Intel 64 and IA-32 Architectures Software Developer Manuals](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)：x86 指令编码与执行语义。
- [Crackmes.one](https://crackmes.one/)：社区 crackme 与难度标注。
