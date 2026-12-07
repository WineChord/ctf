---
tags:
  - 汇编
  - x86-64
  - AArch64
  - GDB
  - ABI
---

# 汇编与调试入门：从 C 表达式到 call-ret

用汇编理解表达式、分支和调用如何操作寄存器与内存；调试则回答「这一次运行」究竟取了哪条路径。本页只讨论 Linux 用户态：x86-64 使用 System V ABI（应用二进制接口，规定参数、返回值和寄存器保存责任），AArch64（64 位 Arm 架构）使用 AAPCS64（Arm 64 位过程调用标准），不讨论 Windows x64 的 `RCX` 首参约定。先读[逆向练习路线](practice.md)与[字节、编码与端序](../fundamentals/bytes-encoding.md)，并准备一个能编译、运行 ELF（常见的 Linux 可执行与目标文件格式）的 Linux 环境。

!!! warning "边界与记录"

    只编译、反汇编和调试自己写的样本。动态分析使用自有或明确授权的实验环境；平台挑战按其提供的调试权限操作，来源不明的附件先隔离检查；pwn.college 的挑战按平台规则不公开完整题解、flag 或通关过程。样本来源和命令报错留在私有记录中，公开内容只写可复现的通用方法。

## 1. 先修与工具

需要能读懂 C 的变量、数组、指针、函数参数和返回值，知道十六进制与补码，会在终端里编译和运行程序。缺少这些先补 [Python 解题工作台](../fundamentals/python.md)与[工具与工作台](../guide/tooling.md)。开始前用下面三项自测；有一项做不到，先补对应基础再继续。

| 检查 | 达标表现 |
| --- | --- |
| 编译与运行 | 能写一个输出 `ok` 的 C 程序，并用 `cc -Wall -Wextra -O0 -g` 生成可执行文件 |
| 读 C 控制流 | 能按执行顺序解释 `for (int i = 0; i < 4; ++i)` 的初始化、比较和自增 |
| 使用终端工具 | 能运行 `file`、`objdump`，并启动 `gdb -q` |

| 工具 | 用途 | 本页用到的命令 |
| --- | --- | --- |
| C 编译器 | 源码到汇编、可执行文件 | `cc`、`clang`、`gcc` |
| `file`、`readelf` | 文件类型、架构、ELF 头 | `file`、`readelf -h` |
| `objdump` | 静态反汇编 | `objdump -d -M intel` |
| GDB | 断点、单步、寄存器与内存 | `break`、`run`、`info registers` |

课程练习按 [Computing 101](https://pwn.college/computing-101/) 的 Control Flow、Assembly Assortment 与 Debugging Refresher 模块推进（模块名称按 2026-12-07 官方页面核对）。

Apple Silicon 上的 macOS 默认是 Mach-O（macOS 的可执行文件格式）环境，不能把本页的 ELF 命令输出当成同一件事；若本机没有 Linux ELF 工具，使用匹配架构的 Linux 环境。下面统一以 Linux 为例。

## 2. 一个可编译的样本

```c
#include <stdio.h>

static int mix(int x, int y) {
    return ((x + 7) ^ y) * 3;
}

int main(void) {
    int total = 0;
    for (int i = 0; i < 4; ++i) {
        total += mix(i, 5);
    }
    printf("%d\n", total);
    return total != 126;
}
```

`mix` 先加 7，再与 `y` 异或，最后乘 3；`main` 对 `i=0..3` 调用它并累加。手算结果是 $6+39+36+45=126$，所以成功时退出码为 0。循环边界和参数都是常量，方便观察优化前后的差别。

```bash
cc -Wall -Wextra -O0 -g sample.c -o sample-O0
cc -Wall -Wextra -O2 -g sample.c -o sample-O2
./sample-O0; echo "exit=$?"
./sample-O2; echo "exit=$?"
```

预期两者都输出 `126`，退出码为 0。

!!! note "默认保护不关闭"

    这两条命令没有添加 `-no-pie`、`-fno-stack-protector` 或 `-z execstack`，也没有修改文件权限。`-g` 只生成调试信息，`-O0` 只选择低优化级别，它们都不负责关闭 PIE（位置无关可执行文件）、NX（不可执行内存）或栈保护；实际启用了哪些保护由编译器、链接器和发行版决定，用 `file` 与 `readelf` 观察，不要凭命令猜。`-O2` 仍使用同一套默认保护。

`file ./sample-O0` 常会显示 `ELF 64-bit LSB pie executable`，`readelf -h` 的 `Type` 可能是 `DYN`。这表示地址可在装载时重定位，不代表程序没有保护；`DYN` 常见于 PIE 或共享库，`EXEC` 表示固定基址的可执行文件，也不等于没有其他保护。

## 3. 表达式怎样变成指令

| C 表达式 | 典型指令 | 说明 |
| --- | --- | --- |
| 读取参数 `x` | `mov eax, edi` | 参数在 `edi`；写 `eax` 会清零 `rax` 高 32 位 |
| `x + 7` | `add eax, 7` 或 `lea eax, [rdi+7]` | `add` 改标志，`lea` 不改 |
| `(x + 7) ^ y` | `xor eax, esi` | 按位异或，改标志 |
| `... * 3` | `imul eax, eax, 3` 或 `lea eax, [rax+rax*2]` | 优化常用 `lea`；`imul` 的标志更复杂 |
| `if (a < b)` | `cmp a, b` 后接 `jl` | 有符号比较；无符号用 `jb` |
| `for (...)` | `cmp`、条件跳转、`jmp` | 可能被改写成 `do-while` 形状 |
| 调用 `f(a, b)` | `mov edi, a`、`mov esi, b`、`call f` | 返回值在 `eax` |
| `return v` | `ret` | `rax` 已含返回值 |

`mov` 和 `lea` 都不改标志。`add`、`sub`、`xor`、`imul` 会改标志；`imul` 只保证 `OF`、`CF` 有意义，其他标志不要依赖。`lea` 计算有效地址，不访问内存，因此常被编译器用来做加法和乘以 3 这类算术。C 的 `if (a < b)` 不会直接变成一条「小于」指令，而是先比较，再按标志跳转：

```asm
cmp eax, 4
jge .Ldone
```

### 3.1 寄存器

寄存器是 CPU 内部可直接寻址的小块存储，比内存访问更快，但数量有限。

| 寄存器 | System V 中的角色 | 保存责任 |
| --- | --- | --- |
| `rax` | 返回值、临时值 | 调用者 |
| `rdi`、`rsi`、`rdx`、`rcx`、`r8`、`r9` | 前 6 个整型或指针参数 | 调用者 |
| `r10`、`r11` | 临时值 | 调用者 |
| `rbx`、`rbp`、`r12`–`r15` | 被调用者保存 | 被调用者 |
| `rsp` | 栈指针 | 由调用约定维护 |
| `rip` | 指令指针，断点处指向将执行的指令 | 由 `call`、`ret` 改变 |
| `rflags` | 条件标志 | 由算术、逻辑指令改变 |

写 32 位寄存器会把对应 64 位寄存器的高 32 位清零，例如写 `eax` 后 `rax` 的高半部分为 0。参数寄存器在进入函数时由调用者放好。caller-saved（调用者保存）寄存器在调用后可能被改写，调用者若要保留其值，必须自己先保存；callee-saved（被调用者保存）寄存器由被调用函数负责恢复原值。

### 3.2 标志与条件跳转

| 标志 | 含义 | 常见来源 |
| --- | --- | --- |
| `ZF` | 结果为零 | `cmp`、`test`、`add`、`xor` |
| `SF` | 结果最高位为 1，按有符号解释时为负 | 算术、逻辑指令 |
| `OF` | 有符号溢出 | `add`、`sub`、`imul` |
| `CF` | 无符号进位或借位 | `add`、`sub`、移位 |

| 跳转 | 条件 | 用途 |
| --- | --- | --- |
| `je`、`jne` | `ZF=1`、`ZF=0` | 相等、不相等 |
| `jg` | `ZF=0` 且 `SF=OF` | 有符号大于 |
| `jge` | `SF=OF` | 有符号大于等于 |
| `jl` | `SF≠OF` | 有符号小于 |
| `jle` | `ZF=1` 或 `SF≠OF` | 有符号小于等于 |
| `ja` | `CF=0` 且 `ZF=0` | 无符号大于 |
| `jae` | `CF=0` | 无符号大于等于 |
| `jb` | `CF=1` | 无符号小于 |

`cmp eax, 4` 后，`jl` 按有符号解释，`jb` 按无符号解释；同一组位可能得出不同结果。`test eax, eax` 相当于用 `and` 设置标志但不写回，常用来判断是否为零。`inc`、`dec` 会改 `ZF`、`SF`、`OF`，但不改 `CF`，这是容易漏掉的细节。

## 4. 反汇编与 GDB

反汇编把机器码解码成汇编文本，回答「这条指令是什么」；它不知道某次运行实际取了哪条分支。

```bash
objdump -d -M intel --disassemble=mix ./sample-O0
objdump -d -M intel --disassemble=mix ./sample-O2
```

不加 `--disassemble` 会看到整个文件。`-M intel` 只让输出使用 Intel 语法；GDB 中可用 `set disassembly-flavor intel` 统一。AArch64 没有 Intel 语法开关，直接使用 `objdump -d`。第二条命令可能提示找不到 `mix`，这通常表示它已被内联或消除，而不是文件损坏。完整命令查 [GDB User Manual](https://sourceware.org/gdb/current/onlinedocs/gdb.html/)。

```text
$ gdb -q ./sample-O0
(gdb) set disassembly-flavor intel
(gdb) break mix
(gdb) run
(gdb) info registers rdi rsi rsp rip
(gdb) x/4i $pc
(gdb) ni
(gdb) finish
(gdb) p/x $eax
```

第一次命中断点时，`rdi` 是当前的 `i`（第一次为 0），`rsi` 固定为 5；返回后 `rax` 是本次 `mix` 的返回值。

`break mix` 使用符号而不是固定地址，因此 PIE 装载后也能命中。`x/4i $pc` 查看当前指令，`ni` 执行一条机器指令，`finish` 运行到当前函数返回。`p/x $rdi` 可以单独看参数，`x/8bx $rsp` 查看栈顶字节。不要把 `objdump` 里的链接时地址直接抄进 `break *0x...`；PIE 的运行时基址可能变，符号断点或 `starti` 后的运行时地址才可靠。

建议按这个顺序练习：先运行 `-O0` 版本确认输出，再用 `objdump` 找 `mix`，然后在 `break mix` 处看参数和返回地址，单步几条指令，最后用 `-O2` 对照。

## 5. 跳转、循环与 call-ret

```asm
    xor eax, eax        ; total = 0
    xor ecx, ecx        ; i = 0
.Lcheck:
    cmp ecx, 4
    jge .Ldone
    add eax, ecx
    inc ecx
    jmp .Lcheck
.Ldone:
```

这是 `total = 0 + 1 + 2 + 3` 的循环骨架。`for` 通常先初始化，再在循环头比较并条件跳转，循环体末尾跳回。编译器可以把 `while` 改写成 `do-while` 形状，把条件放在底部，或直接展开、向量化、删除循环；看到的跳转结构不能直接等同于源码写法。样本的循环在 `total += mix(i, 5)` 中还要跨过 `call`，因此 `total` 和 `i` 必须在调用前后保存到 callee-saved 寄存器或栈槽里，不能指望 caller-saved 寄存器在调用后保持不变。

栈是后进先出的内存区域，用来保存返回地址、局部变量和被保存的寄存器。`call` 做两件事：把下一条指令的地址压入栈，并跳到目标；`ret` 从栈顶弹出返回地址并跳回。x86-64 下每次 `call` 让 `rsp` 减 8，`ret` 让它加 8。System V 要求调用前 `rsp` 按 16 字节对齐；压入 8 字节返回地址后，被调用函数入口的 `rsp` 比 16 的倍数少 8，即 `rsp mod 16 = 8`。函数若还要调用别人，需要在序言或调用前调整栈，使再次 `call` 前恢复对齐。`push rbp; mov rbp, rsp; sub rsp, N` 只是常见序言，`N` 要按再次调用前的 16 字节对齐选取，它并非 ABI 强制格式。

下面是一段简化伪汇编，用 `lea` 表示乘以 3，省略了栈帧（一次函数调用在栈上占用的区域）和保存寄存器的序言。它不是某次编译的逐字输出，但保留了参数寄存器、返回值和 `call-ret` 的关系。

```asm
mix:
    mov eax, edi        ; eax = x
    add eax, 7          ; eax = x + 7
    xor eax, esi        ; eax = (x + 7) ^ y
    lea eax, [rax+rax*2] ; eax = eax * 3
    ret
```

跟踪一次 `mix(1, 5)`。设调用前 `rsp` 为 `R`，`R` 按 16 字节对齐；`rax` 的入口值不被这段代码读取。

| 步骤 | 指令 | `rax` | `rdi` | `rsi` | `rsp` | `ZF/SF/OF/CF` | 说明 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | `call mix` 前 | 未定义 | 1 | 5 | `R` | 无关 | 调用者已放好参数 |
| 1 | `call` 后，`mix` 入口 | 未定义 | 1 | 5 | `R-8` | 无关 | 返回地址在 `[rsp]`，`rip=mix` |
| 2 | `mov eax, edi` | 1 | 1 | 5 | `R-8` | 不变 | 写 `eax`，`rax` 高 32 位清零 |
| 3 | `add eax, 7` | 8 | 1 | 5 | `R-8` | 0/0/0/0 | `ZF/SF/OF/CF` 均为 0 |
| 4 | `xor eax, esi` | 13 | 1 | 5 | `R-8` | 0/0/0/0 | 结果非零、非负，无进位 |
| 5 | `lea eax, [rax+rax*2]` | 39 | 1 | 5 | `R-8` | 不变 | 只算地址，不读内存，不改标志 |
| 6 | `ret` | 39 | 1 | 5 | `R` | 不变 | 弹出返回地址，`rip` 回到调用点 |

表中每个被这段代码使用的通用寄存器都列出了变化；`rip` 在 `call` 和 `ret` 时发生跳转，其余指令按顺序前进。第 3、4 步设置了标志，但函数里没有条件跳转，所以这些标志对结果没有影响。真实编译器在 `-O0` 下可能把参数和局部变量放在栈上，并把乘法写成 `imul`；理解每一步的数据流比背指令序列重要。

!!! warning "不要把 rbp 当固定地图"

    `-O0` 常见 `push rbp; mov rbp, rsp`，但 `-O1`、`-O2` 常省略帧指针（指向当前栈帧的寄存器），`rbp` 可能变成普通寄存器。函数还可能被内联、尾调用优化，栈槽会复用，叶函数（不再调用其他函数的函数）也可能使用 red zone（栈顶以下 128 字节的临时区域）。不要假设某个局部变量永远在 `[rbp-8]`，也不要把一次调试中的 `rsp` 偏移写死；用符号、源码行和实际反汇编定位。

对这份样本，在没有未定义行为时，`-O2` 可能把循环折叠成常量 `126`，`-O0` 通常保留循环和 `call mix`；两者输出相同，反汇编结构不同。

## 6. AArch64 对照

两套规则分别见 [x86-64 psABI](https://gitlab.com/x86-psABIs/x86-64-ABI) 与 [AAPCS64](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)。

| 项目 | x86-64 System V | AArch64 AAPCS64 |
| --- | --- | --- |
| 整型或指针参数 | `rdi`、`rsi`、`rdx`、`rcx`、`r8`、`r9` | `x0`–`x7` |
| 返回值 | `rax`，必要时 `rdx` | `x0`，必要时 `x1` |
| 浮点参数与返回值 | `xmm0`–`xmm7`，返回 `xmm0` | `v0`–`v7`，返回 `v0` |
| 整型被调用者保存 | `rbx`、`rbp`、`r12`–`r15` | `x19`–`x29` |
| 返回地址 | `call` 压入栈 | `bl` 写入 `x30` |
| 栈指针 | `rsp`，调用前 16 字节对齐 | `sp`，保持 16 字节对齐 |
| 帧指针 | `rbp`，可选 | `x29`，可选 |
| 条件跳转 | `rflags` 加条件跳转 | `NZCV` 加 `b.cond`、`cbz` |
| 调用与返回 | `call`、`ret` | `bl`、`ret` |

AArch64 的 x0–x17 通常按调用者保存处理；x18 的专门用途由平台决定，可移植代码不依赖它作为普通临时寄存器；x19–x29 由被调用者保存。

AArch64 的 `bl` 把返回地址写入 `x30`，不压栈；`ret` 跳到 `x30`。因此嵌套调用时，函数通常先用 `stp`（成对存储）把 `x29`、`x30` 保存到栈上，例如 `stp x29, x30, [sp, #-16]!`，返回前用 `ldp`（成对读取）恢复，例如 `ldp x29, x30, [sp], #16`。叶子函数可以不保存 `x30`，但若改写 `x29`，仍要按 callee-saved 规则恢复。`sp` 必须保持 16 字节对齐。

AArch64 没有 `rflags`，条件标志是 `NZCV`（Negative、Zero、Carry、Overflow）；`cmp w0, #4` 实际执行 `subs wzr, w0, #4`，然后 `b.lt` 按有符号、`b.lo` 按无符号跳转。`cbz`、`cbnz` 直接比较寄存器是否为零，不依赖前面的标志。AArch64 的 `add` 默认不改标志，需要 `adds`；`adds`、`subs` 末尾的 `s` 表示设置标志，x86-64 的 `add` 默认改标志。

在 AArch64 的 GDB 中，用 `info registers x0 x1 sp pc` 查看参数和位置；`set disassembly-flavor` 是 x86 的选项，不要套用。

`x29` 也只是约定的帧指针，优化后可能省略；不要依赖固定的 `[x29-...]` 偏移。写 `w0` 会把 `x0` 的高 32 位清零。

```asm
mix:
    add w0, w0, #7
    eor w0, w0, w1
    add w0, w0, w0, lsl #1
    ret
```

参数在 `w0`、`w1`，返回值在 `w0`，其中 `w0` 是 `x0` 的低 32 位；`eor` 是异或，最后一条把 `w0` 变成 $3w_0$。这里没有栈操作，也没有保存 `x30`，因为它是叶子函数，`ret` 仍能使用进入时的 `x30`。

## 7. 自测

先写下判断，再展开核对。

1. `lea eax, [rdi+7]` 会访问内存或修改标志吗？它与 `add eax, 7` 的关键差别是什么？

??? tip "提示"

    `lea` 只计算有效地址，不读取该地址的内存，也不修改标志。`add` 会写回结果并设置算术标志。若 `eax` 已等于 `edi`，两者在这里都计算加 7，但 `lea` 还可以把基址、索引和比例因子组合成一个地址表达式，例如用 `[rdi+rdi*2]` 算出 `3 * rdi`。

2. `cmp eax, 4` 后接 `jl` 与接 `jb`，分别按什么解释？举一个 `eax` 的值让两者结果不同。

??? tip "提示"

    `jl` 按有符号解释，条件为 `SF≠OF`；`jb` 按无符号解释，条件为 `CF=1`。取 `eax=0xffffffff` 与 4 比较：按无符号它是 4294967295，不小于 4，所以 `jb` 不跳；按有符号它是 -1，小于 4，所以 `jl` 跳转。

3. `call` 和 `ret` 各让 `rsp` 变化多少？返回地址存在哪里？

??? tip "提示"

    x86-64 下 `call` 让 `rsp` 减 8，并把下一条指令的地址写到 `[rsp]`；`ret` 从 `[rsp]` 取出地址，再让 `rsp` 加 8。AArch64 的 `bl` 不压栈，而是把返回地址写入 `x30`。

4. 为什么不能假定局部变量总在 `[rbp-8]`？

??? tip "提示"

    `rbp` 只是可选的帧指针。优化编译可能省略帧指针，把 `rbp` 当普通寄存器；还可能内联函数、复用栈槽、把变量放进寄存器。调试时应结合符号、源码行和当前反汇编定位，不能把一个版本的偏移套到另一个版本。

5. 同一份 C 程序用 `-O2` 后，`mix` 符号消失、循环也不见了，说明程序被篡改了吗？

??? tip "提示"

    不能这样判断。优化可以在保持可观察行为的前提下内联函数、常量折叠和删除循环；符号消失只是编译结果不同。应在 `-O0` 下先读控制流，再用 `-O2` 对照；若源码含未定义行为，优化后的结果可能不再符合直觉，这时要回到语言规则检查。

6. 在默认 PIE 的程序上，为什么不能直接用 `objdump` 里的地址下断点？应该怎样查看第一个参数？

??? tip "提示"

    `objdump` 显示的是链接时地址，PIE 装载后整体会加上运行时基址；直接 `break *0x...` 可能落空或落到错误位置。用 `break mix` 这类符号断点，运行后用 `info registers rdi` 看第一个整型参数；若是字符串指针，再用 `x/s $rdi` 查看内容。

## Reference

- [pwn.college · Computing 101](https://pwn.college/computing-101/)：机器码、内存、控制流、汇编与调试的当前课程入口。
- [GDB User Manual](https://sourceware.org/gdb/current/onlinedocs/gdb.html/)：断点、单步、寄存器、内存与反汇编命令的官方手册。
- [x86-64 psABI](https://gitlab.com/x86-psABIs/x86-64-ABI)：System V x86-64 的参数、返回值、寄存器保存与栈对齐规范。
- [AAPCS64](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)：AArch64 过程调用标准，包含 `x0`–`x7`、`x30` 和栈对齐规则。
- [GCC · Optimize Options](https://gcc.gnu.org/onlinedocs/gcc/Optimize-Options.html)：优化级别、帧指针省略和循环变换的官方说明。
