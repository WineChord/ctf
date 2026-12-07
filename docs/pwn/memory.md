# 内存、调用约定与保护：从源码到进程

读源码时容易把变量按声明顺序想象成相邻排列，把 `malloc` 之后想象成连续堆。真实布局却由某次编译、链接和装载决定，受架构、ABI（应用二进制接口，规定参数、寄存器与对象布局）、优化选项、libc 和内核影响。

先修：能读写 C 的数组、指针和结构体，知道字节与端序，能在 Linux 上编译程序，并会用 GDB 的断点、单步和 `x` 查看内存；字节与端序可先复习[字节、编码与端序](../fundamentals/bytes-encoding.md)。本文只针对自建样本，不提供完整利用链；动态实验遵守[实验安全](../guide/lab-safety.md)，也不把平台题号当固定知识。

!!! info "核对日期与练习边界"

    核对日期：2026-12-07。本文不绑定具体挑战、题号或在线实例。[pwn.college](https://pwn.college/) 的挑战用于课程评分，官方希望不要公开完整题解，练习记录应保持私有。picoCTF 旧题已迁至 CyLab Security Academy，需要时在[学习者入口](https://cylabacademy.org/learners.html)和[题库](https://learn.cylabacademy.org/library)中搜索，具体可用性以当前页面为准。

## 1. 对象、边界与生命周期

C 标准描述抽象机器，不是「变量在栈上的排列图」。编译器可以把局部变量放进寄存器、消除未观察到的写入、重排或插入填充；优化后源码函数还可能被内联，没有独立栈帧。因此 `a` 声明在 `b` 前，不能推出 `&a < &b` 或两者相邻。

对象是一块有类型、大小和对齐要求的存储；边界是其有效范围，生命周期是从存在到失效。数组下标不检查边界，越界读或写是未定义行为（UB，标准不保证结果），不是「读到下一个字段」的可移植技巧。

| 存储期 | 何时开始 | 何时结束 | 常见错误 |
| --- | --- | --- | --- |
| 自动 | 进入块或函数 | 离开块或函数 | 返回局部数组地址，之后解引用 |
| 静态 | 程序装载 | 进程结束 | 误以为每次调用都重新初始化；并发共享 |
| 动态分配 | `malloc` 等成功返回 | `free` 或进程结束 | 越界写坏分配器元数据、`free` 后继续用、重复释放 |

`sizeof` 对数组给出总字节数，对指针只给指针大小；不能用 `sizeof p` 得到 `malloc` 容量。`malloc` 可用空间可能大于请求值，这是分配器细节；`calloc(n, size)` 检查乘法溢出，`malloc(n * size)` 不会。`free` 结束生命周期，残留指针不会让对象复活。

堆（heap）也不是语言规范的一部分：glibc 的小块常来自 `brk` 堆或线程 arena，大块可能用 `mmap`；阈值、块头和对齐随 libc 版本变化。因此「堆在代码后面」「相邻块连续」都只是当前实现的观察。

## 2. 栈帧与 System V AMD64 调用约定

x86-64 Linux 通常使用 System V AMD64 ABI。栈帧是函数在运行栈上的区域。下面的布局适用于保留帧指针且未优化的情况，能帮助读序言和尾声，但并非所有二进制都如此：

```text
高地址
+-------------------------------+
| 第 7 个及之后的参数           |  rbp + 16 起
+-------------------------------+
| 返回地址                       |  rbp + 8
+-------------------------------+
| 上一层保存的 rbp               |  rbp
+-------------------------------+
| 局部变量、填充、canary 等      |  负偏移，顺序不固定
| ...                           |
+-------------------------------+
| 当前 rsp                      |
低地址
```

栈向低地址增长。`call` 压入返回地址，`ret` 取出；`rbp` 常作为帧基址，`rsp` 是栈顶。省略帧指针时，局部变量用 `rsp` 相对寻址，或由叶子函数使用红区（red zone，`rsp` 以下 128 字节、信号处理不覆盖的临时区域）；`rbp` 可能只是普通寄存器。编译器还能重排变量，因此「返回地址减缓冲区」的差值必须实测。

| 项目 | System V AMD64 常见规则 |
| --- | --- |
| 前 6 个整数或指针参数 | `rdi`、`rsi`、`rdx`、`rcx`、`r8`、`r9` |
| 第 7 个及之后的参数 | 放在栈上；进入被调函数后通常从 `rsp + 8` 开始 |
| 返回值 | `rax`；某些返回值还会使用 `rdx` |
| 保存责任 | 被调函数保存 `rbx`、`rbp`、`r12`–`r15`；其余按 caller-saved 处理 |
| 浮点或向量参数 | `xmm0`–`xmm7`；可变参数函数还在 `al` 中记录使用的向量寄存器数 |
| 栈对齐 | `call` 执行前 `rsp` 为 16 字节的倍数；入口处 `rsp + 8` 为 16 的倍数 |

精确地说，`call` 前 $rsp \bmod 16 = 0$；压入 8 字节返回地址后，入口处 $rsp \bmod 16 = 8$，即 $(rsp + 8) \bmod 16 = 0$。被调函数在调用下一个函数前要恢复这个条件；常见 `push rbp` 加 16 的倍数减栈正好维持。这是整数调用的基线；栈上传入 32 字节或 64 字节对齐的向量参数时要求更严。

函数调用和系统调用是两套约定。系统调用（syscall）是程序请求内核服务的入口；`syscall` 指令不把返回地址压到用户栈，而用 `rcx` 保存返回位置、`r11` 保存 RFLAGS。易错点是第 4 个整数参数：C 函数用 `rcx`，Linux x86-64 系统调用用 `r10`。

| 项目 | C 函数（System V AMD64） | Linux x86-64 系统调用 |
| --- | --- | --- |
| 进入方式 | `call`，返回地址压栈 | `syscall` 指令 |
| 调用编号 | 无 | `rax` |
| 第 1–6 个整数参数 | `rdi`、`rsi`、`rdx`、`rcx`、`r8`、`r9` | `rdi`、`rsi`、`rdx`、`r10`、`r8`、`r9` |
| 返回 | `rax` | `rax`；内核用负值表示错误，libc 包装常转成 `-1` 并设置 `errno` |
| 调用后必须按被改写处理 | 按 ABI 的 caller-saved 集合 | 至少 `rax`、`rcx`、`r11` |
| 第 7 个参数 | 栈 | 没有第 7 个参数寄存器；更多数据通过指针或结构体传递 |

直接把函数原型套到裸系统调用上，第 4 个参数就会错位，后续布局也可能跟着出问题。读 `strace`、libc 包装或手写汇编时，先分清当前是函数 ABI 还是内核 ABI。

## 3. ELF：文件视图与装载视图

ELF（Executable and Linkable Format，可执行与可链接格式）有链接视图和装载视图。section（节）主要服务链接、符号和调试；segment（段）由程序头描述，是内核和动态装载器映射内存的单位。一个 `PT_LOAD` 可含多个 section，也可能因页对齐把相邻内容一起映射。

| 维度 | Section | Segment |
| --- | --- | --- |
| 描述表 | section header | program header |
| 典型成员 | `.text`、`.rodata`、`.data`、`.bss`、`.got` | `PT_LOAD`、`PT_INTERP`、`PT_DYNAMIC`、`PT_GNU_STACK`、`PT_GNU_RELRO` |
| 主要使用者 | 链接器、调试器、符号工具 | 内核与动态装载器 |
| 权限表达 | `sh_flags` 给出节属性 | `p_flags` 的 R/W/X 决定映射权限 |
| 是否必需 | 装载不一定需要，可由工具移除 | 可执行文件装载所需 |
| 地址与偏移 | `sh_offset`、`sh_addr` | `p_offset`、`p_vaddr` |

不要把 section 的 `Address` 和 segment 的 `Offset` 当同一坐标系。文件偏移是文件中的位置，虚拟地址是装载后的地址；PIE 地址还相对装载基址。`.bss` 典型地「占内存不占文件」：`p_memsz` 大于 `p_filesz`，多出部分由 loader 清零。`.data` 的初值来自文件，`.text` 通常只读可执行，`.got`/`.got.plt` 是动态链接的全局偏移表（GOT）。section header 可被去掉，但 `PT_LOAD` 等程序头仍足以装载。

```bash
file ./memory_layout
readelf -hW ./memory_layout
readelf -lW ./memory_layout
readelf -SW ./memory_layout
readelf -dW ./memory_layout
```

`-lW` 看 segment 与 `p_flags`，`-SW` 看 section 与 `sh_flags`，`-hW` 看 `e_type` 与入口，`-dW` 看 `NEEDED`、`BIND_NOW` 等动态项。`readelf -lW` 的 Section to Segment mapping 能把两者对应起来。

不要用 `ldd` 检查来源不明的样本。手册明确警告，它可能直接执行程序或 ELF 解释器，从而执行任意代码。优先只读查看 `readelf -dW` 的 `NEEDED`；对未知样本仍应隔离，解析器不是绝对安全边界。

## 4. 保护机制

保护分别落在编译、链接、装载和内核层，不能用一个 `checksec` 标签概括。ASLR（地址空间布局随机化）改变每次运行的基址；PIE（位置无关可执行文件）让主程序代码随基址重定位；NX（不可执行）让数据页不能执行；canary（栈保护值）检测部分栈破坏；RELRO（重定位只读）限制重定位相关区域的写权限。

| 机制 | 生效层与观察 | 它防什么、不防什么 |
| --- | --- | --- |
| ASLR | 内核在 `exec` 时选择映射基址。读 `/proc/sys/kernel/randomize_va_space`：`0` 关闭，`1` 随机化 mmap、栈、vDSO 和 PIE 代码，`2` 还随机化 brk 堆。GDB 可能默认关闭随机化，先看 `show disable-randomization`。 | 提高猜地址成本；不改变程序内部的相对偏移，也不修复越界。 |
| PIE | 编译器与链接器生成可重定位可执行文件。`readelf -hW` 常见 `ET_DYN`，但共享库也是 `ET_DYN`，不能只凭类型判断。 | 与 ASLR 独立：没有 ASLR 时 PIE 也可能落在固定基址；没有 PIE 时共享库、栈和堆仍可随机。 |
| NX | 链接器用 `PT_GNU_STACK` 标记栈需求，内核按页设置不可执行。`readelf -lW` 中 `GNU_STACK` 的 `RWE` 表示可执行栈，`RW` 通常表示不可执行。 | 阻止在栈或堆数据上直接执行代码；不阻止 ROP/JOP，也不阻止读写。需要 CPU 和内核支持。 |
| canary | 编译器在局部缓冲区与控制数据之间放 guard，函数返回前检查。`objdump -d` 可见 `fs:0x28` 读取和 `__stack_chk_fail` 调用；不同 libc 的 TLS 细节可能不同。 | 只覆盖部分函数和部分栈破坏；堆错误、越界读、任意写不一定触发。泄漏或精确保留 canary 仍可绕过。 |
| RELRO | 链接器和动态装载器。`readelf -lW` 的 `PT_GNU_RELRO` 与 `readelf -dW` 的 `BIND_NOW`/`FLAGS` 一起看。 | 让重定位相关区域在完成重定位后只读；不保护其他可写数据，也不修复写原语。 |

RELRO 常见两档：Partial 让部分重定位区只读，但 `.got.plt` 仍可惰性绑定；Full 在启动时完成重定位，GOT 通常整体只读。常见开关 `-Wl,-z,relro,-z,now`；`-z lazy` 保留延迟绑定。PIE、ASLR、NX、canary 与 RELRO 彼此独立，不能由一个标签推断其余组合。GNU_STACK 描述的是栈的需求，其他数据页是否可执行仍要查看运行时映射。

## 5. 在自有样本上测量

下面的程序只读取自己的对象、在边界内写入，不构造溢出。`add_eight` 用于在 GDB 中检查 8 个整数参数；`inspect_stack` 用于检查典型栈帧和对象地址；结构体偏移与数组长度都来自实际编译结果。

```c
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

struct record {
    uint8_t tag;
    uint32_t value;
    uint8_t data[8];
};

__attribute__((noinline))
static uint64_t add_eight(uint64_t a, uint64_t b, uint64_t c, uint64_t d,
                          uint64_t e, uint64_t f, uint64_t g, uint64_t h)
{
    return a + b + c + d + e + f + g + h;
}

__attribute__((noinline))
static void inspect_stack(void)
{
    char local[16] = "boundary";
    char neighbor[8] = "next";
    volatile size_t keep = sizeof local;

    printf("local=%p neighbor=%p frame=%p keep=%zu\n",
           (void *)local, (void *)neighbor,
           __builtin_frame_address(0), keep);
    printf("local[0]=%c local[15]=%d\n", local[0], local[15]);
}

int main(void)
{
    struct record *heap = calloc(1, sizeof *heap);
    int numbers[4] = {1, 2, 3, 4};

    if (heap == NULL) {
        return 1;
    }

    printf("record size=%zu value_off=%zu data_off=%zu\n",
           sizeof *heap, offsetof(struct record, value),
           offsetof(struct record, data));
    printf("numbers size=%zu count=%zu\n",
           sizeof numbers, sizeof numbers / sizeof numbers[0]);

    for (size_t i = 0; i < sizeof numbers / sizeof numbers[0]; ++i) {
        printf("numbers[%zu]=%d\n", i, numbers[i]);
    }

    if (snprintf((char *)heap->data, sizeof heap->data, "%s", "heap") < 0) {
        free(heap);
        return 1;
    }
    printf("heap=%p data=%p data[0]=%c\n",
           (void *)heap, (void *)heap->data, heap->data[0]);

    printf("add_eight=%llu\n",
           (unsigned long long)add_eight(1, 2, 3, 4, 5, 6, 7, 8));

    inspect_stack();
    free(heap);
    heap = NULL;
    return 0;
}
```

把代码保存为 `memory_layout.c`，在 x86-64 Linux 上编译。先关闭 canary，得到干净的教学帧；后文再打开它做对照：

```bash
gcc -std=c11 -O0 -g -fno-omit-frame-pointer -fno-stack-protector \
    memory_layout.c -o memory_layout
./memory_layout
```

记录程序打印的结构体大小、字段偏移、数组字节数与元素数量。需要对象地址时，在 GDB 中查看对应变量。结构体可能因填充而不是 $1 + 4 + 8 = 13$ 字节，这正说明源码字段顺序不等于无间隙的内存布局。随后只读地看文件结构：

```bash
readelf -hW ./memory_layout
readelf -lW ./memory_layout
readelf -SW ./memory_layout
readelf -dW ./memory_layout
```

重点不是背输出，而是回答：`e_type` 是 `ET_EXEC` 还是 `ET_DYN`？是否有 `PT_INTERP`？`GNU_STACK` 是 `RW` 还是 `RWE`？`GNU_RELRO` 的范围在哪？`.text`、`.data`、`.bss` 分别落在哪个 `LOAD` 段？`NEEDED` 有哪些？

接着在 GDB 中看函数调用和栈帧：

```text
$ gdb -q ./memory_layout
(gdb) show disable-randomization
(gdb) break *add_eight
(gdb) run
(gdb) info registers rdi rsi rdx rcx r8 r9 rsp
(gdb) x/3gx $rsp
(gdb) continue
(gdb) break inspect_stack
(gdb) run
```

在 `inspect_stack` 中反复 `next`，直到停在 `printf` 行，然后查看局部对象和帧：

```text
(gdb) p/x &local
(gdb) p/x &neighbor
(gdb) p/x $rbp
(gdb) p/d (char *)($rbp + 8) - &local[0]
(gdb) info proc mappings
```

第一组使用 `break *add_eight` 停在机器指令入口、函数序言执行之前。此时调试器显示的源码参数可能尚未正确定位，本处以寄存器与栈内容核对参数。此时 `x/3gx $rsp` 的第一项是返回地址，后两项对应第 7、8 个整数参数；这验证了前 6 个在寄存器、后续在栈上。第二组命令的差值只属于这次构建；换优化级别、编译器或帧指针设置后会变化。`info proc mappings` 展示本次运行的映射，与 `readelf` 的文件视图不是同一层信息。

最后打开 canary 做对照：

```bash
gcc -std=c11 -O0 -g -fno-omit-frame-pointer -fstack-protector-strong \
    memory_layout.c -o memory_layout_canary
objdump -d ./memory_layout_canary | grep -E 'fs:0x28|__stack_chk_fail'
readelf -lW ./memory_layout_canary | grep -E 'GNU_STACK|GNU_RELRO'
readelf -dW ./memory_layout_canary | grep -E 'BIND_NOW|FLAGS'
```

两条汇编特征不一定在每个函数都出现；`-fstack-protector-strong` 只给符合条件的函数加保护。若反汇编没有某个特征，不要立即断言整个二进制没有该保护，先看多个函数和编译器参数。上面的编译开关只用于自己的样本；不要在来源不明的程序上运行 `ldd` 或为了观察而执行它。

## 6. 自测

### 自测 1：源码顺序等于栈顺序吗？

为什么不能根据局部变量的声明顺序，直接推断它们的地址高低或相对偏移？

??? tip "提示：自测 1"

    C 标准不承诺局部变量排列。编译器可放寄存器、删变量、插填充、改偏移，优化还可内联、省帧指针。真实布局只能在对应二进制上用调试器或反汇编测量，并记录编译选项与环境。

### 自测 2：三种「大小」有什么不同？

`sizeof(buf)`、`strlen(buf)` 和 `malloc` 的请求大小，分别说明什么？

??? tip "提示：自测 2"

    `sizeof(buf)` 在 buf 是数组时给出容量字节数，不根据内容寻找零字节；buf 是指针时只给指针大小。`strlen` 是第一个零前的字符数，缺终止符会越界读。`malloc` 请求量只是申请字节数，可用块可能更大，余量不是可移植边界。

### 自测 3：函数参数与系统调用参数

前 6 个整数参数分别放在哪些寄存器？Linux x86-64 的系统调用在第 4 个参数上有什么不同？

??? tip "提示：自测 3"

    C 函数依次使用 `rdi`、`rsi`、`rdx`、`rcx`、`r8`、`r9`。Linux x86-64 系统调用使用 `rdi`、`rsi`、`rdx`、`r10`、`r8`、`r9`，第 4 个参数是 `r10` 而不是 `rcx`；调用号在 `rax`，`syscall` 还会改写 `rcx` 和 `r11`。

### 自测 4：调用前的栈对齐

在 `call` 执行前和进入被调函数后，`rsp` 分别要满足什么条件？

??? tip "提示：自测 4"

    `call` 前 `rsp` 应是 16 字节的倍数；压入 8 字节返回地址后，入口处 `rsp + 8` 应是 16 的倍数。被调函数应在下次调用前恢复，否则对齐敏感的指令或库函数可能出问题。

### 自测 5：segment 与 section

为什么 section header 被去掉后程序仍可能正常装载？`.bss` 为什么会出现 `p_memsz > p_filesz`？

??? tip "提示：自测 5"

    装载器主要看 program header 的 `PT_LOAD` 等 segment，section header 更多用于链接、符号和调试，装载不一定依赖它；普通 strip 主要删除符号和调试信息，是否移除节头表取决于具体工具和选项。`.bss` 的零初始化内容不必进文件，故 `p_memsz` 包含额外的零填充。

### 自测 6：`ldd` 的风险

为什么不能对来源不明的 ELF 直接运行 `ldd`？

??? tip "提示：自测 6"

    `ldd` 可能让装载器执行程序或 ELF 解释器，运行不可信代码。静态核对依赖优先 `readelf -dW` 看 `NEEDED`，未知样本仍要隔离。

### 自测 7：PIE 与 ASLR 的关系

PIE 打开是否等于 ASLR 一定生效？没有 PIE 时 ASLR 还有作用吗？

??? tip "提示：自测 7"

    PIE 是二进制可按基址重定位的属性，ASLR 是内核随机化映射的策略，两者独立。无 ASLR 时 PIE 也可能固定装载；无 PIE 时共享库、栈、堆仍可能随机。`ET_DYN` 也可能只是共享库，不能单凭类型判断。

### 自测 8：canary 与 NX 的边界

canary 和 NX 各自能阻止什么？它们能否覆盖所有内存安全问题？

??? tip "提示：自测 8"

    canary 在部分函数的返回前检查栈上的 guard，主要用于发现连续的栈覆盖；它不覆盖堆错误、越界读或所有写原语，也可能因泄漏而失效。NX 让栈和堆等数据页不可执行，阻止把数据直接当代码执行，但不阻止复用已有代码的 ROP/JOP，也不阻止读写。两者都不能替代完整的边界检查与生命周期管理。

完成自测后，可从 [Pwn 知识地图](index.md)回到全局结构，再按[连续题单](practice.md)选择下一步练习。

## Reference

- [System V AMD64 ABI](https://gitlab.com/x86-psABIs/x86-64-ABI)：x86-64 的寄存器、参数、栈帧与栈对齐规范。
- [System V ABI · ELF](https://www.sco.com/developers/gabi/latest/contents.html)：ELF 文件结构、程序头、section 与 segment。
- [Linux man-pages · syscall(2)](https://man7.org/linux/man-pages/man2/syscall.2.html)：Linux 各架构的系统调用寄存器表。
- [Linux man-pages · elf(5)](https://man7.org/linux/man-pages/man5/elf.5.html)：程序头、section、`PT_LOAD` 与 `p_memsz`。
- [Linux kernel · /proc/sys/kernel](https://docs.kernel.org/admin-guide/sysctl/kernel.html)：`randomize_va_space` 的 0/1/2 语义。
- [GNU ld · Options](https://sourceware.org/binutils/docs/ld/Options.html)：`-z relro`、`-z now`、`noexecstack` 与 `GNU_RELRO`。
- [GCC · Instrumentation Options](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html)：`-fstack-protector-strong` 与 canary 检查。
- [Linux man-pages · malloc(3)](https://man7.org/linux/man-pages/man3/malloc.3.html)：分配、零初始化、溢出检查与释放语义。
- [Linux man-pages · ldd(1)](https://man7.org/linux/man-pages/man1/ldd.1.html)：不可信样本上 `ldd` 的执行风险。
