# Pwn 连续题单：从栈边界到基础 ROP

本页的目标是把四件事练成可重复动作：量出偏移、解释调用约定、证明控制流去了哪里、区分本地与远端环境。动态练习使用自己的隔离样本或平台为本题启动的实例。先建立输入与布局的观察，再解释控制流与环境。

先修是 C 指针与数组、x86-64 调用约定、ELF 与 GDB。下面六项自测都能完成，再进入题单；否则先补[字节、编码与端序](../fundamentals/bytes-encoding.md)和 [Python 解题工作台](../fundamentals/python.md)，并在[实验安全](../guide/lab-safety.md)确认实验边界。

| 自测项 | 达标表现 |
| --- | --- |
| C 指针与数组 | 能解释 `a[i]` 与 `*(a+i)` 的关系、数组退化为首地址、越界访问为什么是未定义行为 |
| 栈帧 | 能在保留帧指针的教学样本中确认局部数组、保存的帧指针与返回地址，知道真实布局需测量 |
| x86-64 指令 | 能解释 `call` 压入返回地址、`ret` 弹出返回地址，以及 `rsp`、`rbp`、`rip` 的作用 |
| System V ABI | 能说出前六个整数参数使用的寄存器、返回值寄存器，以及调用前后的栈对齐要求 |
| ELF | 能区分 section 与 segment，能找到解释器、依赖库、入口点、PLT 与 GOT |
| GDB | 能下断点、单步、查看寄存器和内存、反汇编，并能用 `checksec` 做初步核对 |

## A. 从字节交互进入内存基础

先完成 [Playing With Programs](https://pwn.college/fundamentals/) 中数据交互相关的基础练习，区分文本表示、原始字节和换行。随后进入 [Intro to Cybersecurity](https://pwn.college/intro-to-cybersecurity/) 的 Binary Exploitation 内容，按当前模块顺序练最基础的内存问题。

| 顺序 | 练习目标 | 先修 | 自测 |
| --- | --- | --- | --- |
| 1 | Hex 表示与原始字节 | Python bytes 与进制 | 发出的字节与屏幕显示能逐项对应 |
| 2 | 换行与输入边界 | 标准输入和管道 | 解释是否多发了一个换行，避免无条件 strip |
| 3 | 对象边界与相邻数据 | C 数组、指针与调试 | 指出改变了哪个对象，区分崩溃与可控行为 |
| 4 | 简单控制流 | call、ret 与栈 | 观察返回位置与目标函数，不照抄别人的地址 |

这部分按平台当前题面挑基础题，先做容易版本，再尝试对应较难版本。第一轮可用 6～8 道练习建立模型，不要求完成整个 dojo。[Program Security](https://pwn.college/program-security/) 和它的 [Return Oriented Programming](https://pwn.college/program-security/return-oriented-programming/) 模块用于后续专项深入。

pwn.college 的挑战用于课程评分，官方希望不要公开完整题解、解题视频或直播。自己的完整过程保存在私有记录中；这里用原创样本讲概念。平台目录和题面可能调整，具体实例以当前页面为准。

## B. 基础 ROP：ROP Emporium 四题

ROP（返回导向编程）把已有代码中的短指令序列（gadget，通常以 `ret` 结尾）串起来，在 NX（不可执行）下完成调用或写入。ROP Emporium 把 bug 固定为栈溢出，让练习集中在链的设计。官方指南说明所有题启用 NX，并按开启 ASLR（地址随机化）设计；先固定一个架构，不要混用链。

先认识两个 ELF 结构：PLT（过程链接表，外部函数调用的桩）和 GOT（全局偏移表，运行时函数地址）。调用 `system@plt` 与取得 libc 中 `system` 的绝对地址不是同一件事；Full RELRO（重定位只读）还会改变 GOT 能否被改写。相关基础见 [ELF 规范](https://refspecs.linuxfoundation.org/elf/elf.pdf)和 [System V AMD64 ABI](https://gitlab.com/x86-psABIs/x86-64-ABI)。

| 题 | 重点 | 前题关系 | 验收与卡点 |
| --- | --- | --- | --- |
| [ret2win](https://ropemporium.com/challenge/ret2win.html) | 找到已有的 win 函数，用溢出覆盖保存的返回地址 | 完成 A 阶段；能独立量出返回地址相对缓冲区的距离 | 验收：断在 `ret` 前，单步后 `rip` 等于自己测出的目标。卡点：架构不对；用官方页面的常见字节数代替实测；把函数入口地址与返回地址混淆。 |
| [split](https://ropemporium.com/challenge/split.html) | 把字符串与 `system@plt` 重新组合，x86-64 上通常需要先控制第一个参数 | 完成 `ret2win`；知道 `rdi` 是第一个整数参数 | 验收：调用前 GDB 显示 `rdi` 指向字符串，且栈按 ABI 对齐。卡点：漏掉 `pop rdi; ret` 一类过渡；字符串地址或 PLT 地址抄错；把 32 位参数布局套到 64 位。 |
| [callme](https://ropemporium.com/challenge/callme.html) | 连续调用多个导入函数，按顺序设置三个参数 | 完成 `split`；理解 PLT 与多次 `ret` | 验收：在每次调用入口检查三个参数寄存器和顺序，且上一次调用能返回到下一条链。卡点：只成功第一次；参数顺序错；glibc 调用处因栈未对齐而崩溃。 |
| [write4](https://ropemporium.com/challenge/write4.html) | 用写 gadget 把字符串写入可写内存，再把该地址传给 `print_file` | 完成 `callme`；能读 section 与 segment 的权限 | 验收：在 GDB 中按地址 dump 出完整字符串，并确认它位于可写映射；调用参数指向该地址。卡点：写到只读段；字符串没有正确结束；写 gadget 破坏了后续要用的寄存器。 |

x86-64 System V 的前三个整数参数在 `rdi`、`rsi`、`rdx`，返回值在 `rax`；i386 的 cdecl 参数在栈上；ARMv5 常用 `r0`–`r3` 与 `lr`；MIPS o32 使用 `a0`–`a3`、`ra`，还要注意分支延迟槽。调用 libc 前按 ABI 调整 `rsp`；多放一个 `ret` 是常见手段，但要用 GDB 验证。

## C. 专项 ROP：四个变体

专项题在基础链上增加约束：可输入字节受限、可用 gadget 稀疏、初始栈空间不足，或缺少直接设置参数的 gadget。仍然先画数据流，再找 gadget。

| 题 | 重点 | 前题关系 | 验收与卡点 |
| --- | --- | --- | --- |
| [badchars](https://ropemporium.com/challenge/badchars.html) | 某些字节在进入内存时被破坏；坏字符同时约束字符串和地址 | 完成 `write4`；理解字节级异或或编码 | 验收：列出本题坏字符，证明写入内存的字符串已恢复为可用形式，且输入中没有禁用字节。卡点：只检查字符串，忘了 gadget 地址也含坏字节；编码与解码顺序写反。 |
| [fluff](https://ropemporium.com/challenge/fluff.html) | gadget 稀疏，需要较长的数据搬移序列完成写入 | 完成 `write4`；能读较长反汇编 | 验收：单步跟踪数据从寄存器到目标地址的全过程，最终内存中是预期字符串。卡点：gadget 搜索深度不够；中间指令破坏了源或目标寄存器；只看链的长度，不看每条指令的副作用。 |
| [pivot](https://ropemporium.com/challenge/pivot.html) | 初始栈空间不足，把 `rsp` 转到另一块可控内存，再执行更大的链 | 完成 `callme`；理解 PLT/GOT 与栈对齐 | 验收：pivot 后 `rsp` 指向自己布置的第二段链，且下一条 `ret` 从该处取地址；说明所用的 GOT 项如何处理。卡点：目标内存不可写或地址未知；pivot gadget 偏移错误；Full RELRO 下仍假设可以改写 GOT。 |
| [ret2csu](https://ropemporium.com/challenge/ret2csu.html) | 缺少直接设置第三个参数的 gadget 时，复用启动代码中的成组 `pop`、`mov` 和间接 `call` 序列 | 完成 `callme`；能核对反汇编中的寄存器布局 | 验收：在当前二进制中定位实际可用的 csu 序列，GDB 显示三个参数和间接调用目标都正确。卡点：假设 `__libc_csu_init` 一定存在；沿用其他编译器的寄存器布局；没有确认调用后的栈平衡。 |

`ret2csu` 的对应序列存在于练习的构建中，但不保证存在于新 glibc 或新编译器生成的二进制。glibc 2.34 的[启动代码调整](https://github.com/bminor/glibc/commit/035c012e32c11e84d64905efaf55e74f704d3668)改变了动态链接程序的相关启动代码。这是目标构建时链接的 CRT 启动文件的性质，不能只看后来运行它的机器安装了哪个 libc。ROP Emporium 也提醒新版 GCC 可能使用不同寄存器。开始前用符号表和反汇编确认，找不到就换路径。

## D. 偏移必须测量

返回地址相对缓冲区的距离由架构、编译器版本、优化级别、栈对齐和是否保留帧指针共同决定。官方页面的字节数、旧题解的数字，只对应它们当时的目标文件。每次拿到新二进制，至少重新确认三件事：架构、返回地址位置、目标地址是否受 PIE（位置无关）影响。

下面是一个安全的布局观察样本，只打印帧地址，不构造溢出，也不包含 win 函数：

```c
#include <stdio.h>

__attribute__((noinline))
static void layout(void) {
    char buf[32] = {0};
    printf("buf=%p rbp=%p\n", (void *)buf, __builtin_frame_address(0));
    buf[0] = 'A';
}

int main(void) {
    layout();
    return 0;
}
```

把样本保存为 `layout.c`，在 Linux 上保留调试信息和帧指针，再在 `printf` 所在行下断点：

```bash
gcc -g -O0 -fno-omit-frame-pointer layout.c -o layout
gdb -q ./layout
```

```text
(gdb) break layout.c:6
(gdb) run
(gdb) p/x &buf
(gdb) p/x $rbp
(gdb) p/d (char *)($rbp + 8) - &buf[0]
```

x86-64 使用帧指针时，保存的返回地址在 `$rbp + 8`；最后一条命令给出的是本样本中“缓冲区首地址到保存的返回地址”的字节数 $d$。这不是完整利用，只是建立偏移来源的证据。32 位 x86 常见位置是 `$ebp + 4`，ARMv5 与 MIPS 的链接寄存器和栈布局不同，不能把这个式子直接搬过去。还要在实际 `ret` 附近复测，因为序言、尾声和编译器优化都会改变布局。

## E. 字节、stdio 与运行环境

### `str` 与 `bytes`

Python 3 的 `str` 是文本，`bytes` 是 0–255 的字节序列；网络和文件最终传的是字节。`input()` 会去掉行尾换行，`sys.stdin.buffer.readline()` 保留换行；pwntools 的 `recvline()` 默认保留换行，`sendline()` 会补一个换行，`recvuntil(b": ")` 的返回值也包含分隔符。比较前先确认协议是否允许去掉行尾，不要用 `strip()` 删掉有效空白。二进制地址不要先 `decode("utf-8")` 再拼接。

下面的小例子只用标准库，可直接运行：

```python
line = b"flag\n"
assert line.endswith(b"\n")
assert line[:-1] == b"flag"
assert line.decode("ascii") == "flag\n"
```

### stdio 缓冲

C 的 `stdout` 在终端上通常是行缓冲，接到管道或套接字时可能变成全缓冲。程序还没输出提示，不代表它没有执行；可能是 `printf` 的内容仍在缓冲区。写自己的本地样本时，用 `fflush(stdout)`，或在启动时 `setvbuf(stdout, NULL, _IONBF, 0)`。不要用 `stdbuf` 后的本地行为推断远端；远端可能使用不同 PTY、包装器或输出路径。交互脚本要有超时，并保留收到的一小段原始字节。

### 本地、远程、loader 与 libc

ELF 的 `PT_INTERP` 指定动态装载器，`DT_NEEDED` 指定 `libc.so.6` 等依赖。本地主机的 libc 与题目附带的 libc 往往不同，函数和 libc gadget 的偏移也会不同；主程序中的 `ret2csu` 序列是否存在，仍取决于这个主程序的构建。先做只读核对：

```bash
readelf -lW ./chall | grep INTERP
readelf -d ./chall
file ./chall
```

不要在来源不明的程序上直接运行 `ldd`，它可能触发装载器行为。使用题目提供的 loader 与 libc 时，在副本目录中明确指定，不要覆盖系统库：

```bash
./ld-linux-x86-64.so.2 --library-path ./libs ./chall
```

GDB 默认可能关闭 ASLR，远端通常按平台策略开启；即使关闭随机化，远端绝对地址、栈环境和目录仍可能不同。用 [`ld.so(8)`](https://man7.org/linux/man-pages/man8/ld.so.8.html) 确认搜索顺序，用 `readelf` 确认解释器和依赖。若本地成功、远端失败，按“libc 与 loader 不匹配、PIE 与 ASLR 基址不同、stdio 与 PTY 行为不同、包装器或 seccomp 改变环境”四类分别排查，不要只改偏移。

## F. 保护机制

`checksec` 只是摘要，不能替代 ELF 结构证据；最终看程序头、动态段和反汇编。

| 机制 | 先看什么 | 对本题单的影响 |
| --- | --- | --- |
| NX | `GNU_STACK` 是否可执行 | 栈和堆上的数据不能直接当代码执行，控制流要复用已有代码 |
| PIE | ELF 类型与基址 | 主程序代码地址随装载变化，链中不能写死绝对地址 |
| ASLR | 系统随机化设置与运行时映射 | 栈、libc 等基址变化；GDB 的默认设置可能与远端不同 |
| Stack Canary | 函数序言与尾声中的栈保护检查 | 覆盖返回地址时通常会破坏它，函数返回前会检查并终止 |
| RELRO | `GNU_RELRO` 与 `BIND_NOW` | Full RELRO 下 GOT 通常只读，依赖改写 GOT 的 pivot 思路要重新评估 |
| CET/Shadow Stack | ELF 的相应属性与运行平台 | 可能约束返回地址控制，现代环境要单独确认 |

同一份指南不能推出各题都有 canary、PIE 或相同的 RELRO。逐题用 `checksec` 加反汇编核对，不要从题名推断保护组合。

## 自测与复盘

1. 为什么不能把某个题解里的 `40` 直接当作 `ret2win` 的固定偏移？
2. x86-64 的第三个整数参数在哪个寄存器？i386 cdecl 的第三个参数通常在哪里？
3. `recvline()` 的返回值包含换行吗？比较前应怎样处理才不破坏协议？
4. 本地链成功、远端失败时，至少列出三个环境差异。
5. 目标里找不到 `__libc_csu_init` 时，第一步应该验证什么？

??? tip "提示：自测答案"

    1. 偏移随架构、编译器、优化和栈布局变化；必须在当前目标文件上用 GDB 或循环模式测量，并在 `ret` 附近复测。
    2. x86-64 用 `rdx`；i386 cdecl 的参数在栈上，第三个参数在返回地址和两个参数之后，不能套用寄存器约定。
    3. 默认包含行尾换行；按协议精确去掉一个行尾，或用 `recvuntil` 对齐分隔符，不要无条件 `strip()` 掉所有空白。
    4. 常见差异包括 libc 与 loader 版本、PIE 与 ASLR 基址、stdio 缓冲与 PTY、目录与环境、包装器或 seccomp。
    5. 先用 `nm`、`readelf` 和反汇编确认符号与序列是否真的存在；不存在就改用当前二进制或附带 libc 中可用的 gadget，不要假设 ret2csu 普遍可用。

每个阶段留一份私有记录：二进制哈希、架构、保护、偏移测量命令、GDB 观察、失败样本和复测结果。分享学习材料前核对平台规则，避免泄露认证信息和仍在比赛中的答案。进度可记在[学习进度](../guide/progress.md)，卡住时先回到[解题方法](../guide/methodology.md)确认缺少的是哪一层证据。

## 12 周专项安排

共同基础阶段完成 ret2win、split、callme、write4 后，按完整路线第 29～40 周继续：

| 周次 | 任务 | 输出 |
| --- | --- | --- |
| 29～30 | badchars、fluff | 字节限制与每个 gadget 副作用的记录 |
| 31～32 | pivot、ret2csu | 栈迁移、调用参数和适用构建的验证 |
| 33～35 | Program Security 的相关基础与 ROP 模块 | 基础题后做对应较难版本，按当前顺序推进 |
| 36～38 | 格式化字符串或堆基础选一个 | 集中补先修，再做新题，不同时深入全部专题 |
| 39～40 | 选 3～5 道简单到中等比赛题 | 本地复现、环境记录、失败条件与补题 |

这些专题可能需要超过 12 周，先确保能解释当前题的每一步，再增加新题。

## Reference

- [pwn.college · Dojos](https://pwn.college/dojos)：当前课程、模块与挑战入口。
- [pwn.college · Return Oriented Programming](https://pwn.college/program-security/return-oriented-programming/)：调用函数、gadget 与栈迁移的官方课程。
- [ROP Emporium](https://ropemporium.com/)：ret2win 到 ret2csu 的官方练习与多架构下载。
- [ROP Emporium · Beginners' guide](https://ropemporium.com/guide.html)：NX、ASLR、栈对齐、PLT/GOT 与常见陷阱。
- [System V AMD64 ABI](https://gitlab.com/x86-psABIs/x86-64-ABI)：x86-64 参数、返回值和栈对齐。
- [ELF Specification](https://refspecs.linuxfoundation.org/elf/elf.pdf)：ELF 结构、装载与动态链接。
- [GDB Documentation](https://sourceware.org/gdb/documentation/)：断点、寄存器、内存与反汇编参考。
- [glibc 启动代码变更](https://github.com/bminor/glibc/commit/035c012e32c11e84d64905efaf55e74f704d3668)：与 GLIBC_2.34 接口相关的启动代码调整。
- [ld.so(8)](https://man7.org/linux/man-pages/man8/ld.so.8.html)：动态装载器、库搜索路径与 `--library-path`。
