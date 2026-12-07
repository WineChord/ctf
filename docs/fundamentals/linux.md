---
tags:
  - Linux
  - 命令行
  - Bandit
  - Git
---

# Linux 练习路线：从 Bandit 到可迁移的命令行能力

Linux 入门容易变成命令清单，遇到新问题仍不知从哪一层下手。更有效的目标是建立可复述的心理模型，再用 Bandit 的短关卡反复验证。本文以 OverTheWire Bandit 为主线，按 `0→1` 到 `32→33` 分组；只核对官方关卡主题，不记录密码、Flag 或完整通关命令。

!!! info "平台与编号"

    核对日期：2026-12-07。Bandit 入口是 [OverTheWire Bandit](https://overthewire.org/wargames/bandit/)，连接信息以[官方 Level 0 页面](https://overthewire.org/wargames/bandit/bandit0.html)为准。本文的 `n→n+1` 表示已登录 `banditn`、要取得进入 `banditn+1` 的凭据，对应官方 Level n+1 页面；例如 `0→1` 对应 Level 1 页面。关卡主题按官方 Level Goal 逐个核对。picoCTF 旧题已迁至 CyLab Security Academy，需在[学习者入口](https://cylabacademy.org/learners.html)与[题库](https://learn.cylabacademy.org/library)中搜索，本文不依赖旧题号。

不要同时刷完 Bandit 和 Linux Luminarium 两套完整入门。以 Bandit 为主线；某个主题不熟时，用 [pwn.college Linux Luminarium](https://pwn.college/linux-luminarium/) 的对应模块补 2–4 个挑战，再回到 Bandit。SSH、TLS、cron 与 Git 在 Luminarium 的模块列表中没有逐项对应，主要通过 Bandit 和原始文档学习。pwn.college 的规则希望学习者不要公开完整挑战题解，因此公开笔记只保留原创样本与方法，通关记录放在私有目录。

每关走三遍：先预测机制，只查一个必要概念并完成，最后从干净终端复述命令与判断依据。记“为什么”比记密码有用，Bandit 也提示密码可能变化。

不会的选项先看 `man 命令`，Bash 内置命令用 `help`。

## 1. 命令行的心理模型

Shell 先把一行文本拆成命令与参数，再让内核执行程序。程序看不到整行输入，只看到 `argv`、环境、当前目录和三个标准流。这是解释空格、引号、通配和管道异常的基础。

| 对象 | 含义 | 观察方式 |
| --- | --- | --- |
| `argv` | 程序名与参数数组 | 用 `printf '<%s>\n'` 观察参数边界 |
| 当前目录 | 相对路径的起点 | `pwd` |
| 环境 | 键值对，如 `PATH`、`HOME` | `env`、`echo "$PATH"` |
| 文件描述符 0、1、2 | 标准输入（stdin）、标准输出（stdout）、标准错误（stderr） | `ls -l /proc/$$/fd` |
| 退出码 | 0 表示成功，非 0 表示失败 | `echo $?` |

双引号阻止分词和通配，但允许变量展开；单引号把内容全部当作字面量。未加引号的变量会分词，这是文件名带空格时脚本出错的最常见原因。

```bash
printf '<%s>\n' alpha "beta gamma"
```

输出两行，第二行是一个参数；去掉引号后会变成两个参数。

管道只连接 stdout 到下一个程序的 stdin，stderr 默认仍在终端。`cmd > out 2>&1` 与 `cmd 2>&1 > out` 的结果不同，因为文件描述符复制按从左到右执行。`set -o pipefail` 让上游失败不被下游成功掩盖。

## 2. 路径、名字与特殊文件名

绝对路径从 `/` 开始，相对路径从当前目录开始。`.` 是当前目录，`..` 是父目录，`~` 由 shell 展开为 home。隐藏文件只是名字以 `.` 开头，`ls` 默认不列出，`ls -a` 可见。路径逐段解析；符号链接和硬链接不是普通副本。

| 情况 | 风险 | 处理 |
| --- | --- | --- |
| 名字以 `-` 开头 | 被解析为选项 | 写成 `./-name`，或在命令支持时用 `--` |
| 名字含空格 | 被拆成多个参数 | 用双引号包住整个名字 |
| 名字含 `*`、`?` | 被通配符展开 | 用单引号或反斜线转义 |
| 名字以 `.` 开头 | `ls` 默认隐藏 | 用 `ls -a` |

下面的 `demo` 是自造样本，不是关卡答案：

```bash
mkdir -p demo
printf 'dash\n' > demo/-notes
printf 'space\n' > "demo/name with spaces.txt"
cat ./demo/-notes
cat "demo/name with spaces.txt"
```

## 3. 查找、管道与错误流

`find` 的骨架是 `find 起点 表达式 动作`。没有动作时默认打印；多个测试默认按 AND 组合，`!` 取反，`-o` 表示 OR 且优先级较低，复杂条件要加括号。`-size 1033c` 的 `c` 表示字节，默认单位是 512 字节块，单位写错会差一个数量级。`file` 依据魔数和启发式判断类型，扩展名只是提示。

`find` 的 `-readable` 只表示当前用户有读权限，不表示内容是文本；人类可读要结合 `file` 或内容判断。

| 需求 | 常用工具 | 注意 |
| --- | --- | --- |
| 按内容识别 | `file` | 魔数加启发式，不是完整解析 |
| 按属性找路径 | `find` | 测试之间默认 AND |
| 按行筛选 | `grep` | `-n` 保留行号，`-v` 反向选择 |
| 统计重复 | `sort` 后接 `uniq -c` | `uniq` 只合并相邻重复行 |
| 提取可打印串 | `strings` | 适合二进制，不证明语义 |

```bash
printf 'alpha\nbeta\nalpha\ngamma\n' | sort | uniq -c | sort -n
```

`2>/dev/null` 丢弃 stderr；`2>&1` 把 stderr 复制到当前 stdout，位置不同会改变结果。`tee` 把一份流写到文件、另一份继续交给管道。

## 4. 编码、压缩与嵌套层

| 层 | 例子 | 判断依据 | 还原方式 |
| --- | --- | --- | --- |
| 表示 | Base64、hex | 字母表、固定宽度 | `base64 -d`、`xxd -r` |
| 字符替换 | ROT13 | 字母整体移位 | `tr` |
| 压缩 | gzip、bzip2、xz | 魔数（文件头特征字节）、`file` | `gzip -dc` 等 |
| 归档 | tar | `tar -tf` 能列出成员 | 先列后解 |
| 加密 | AES、RSA | 需要密钥与参数 | 不能靠工具猜 |

Base64 不是加密，ROT13 没有密钥，tar 本身不压缩。嵌套时每层都用 `file` 重新判断，输出到新文件并记录哈希值；解归档前先 `tar -tf`，再解到空目录，拒绝绝对路径和 `..`。

```python
import base64
import codecs

def main() -> None:
    raw = base64.b64decode("TGludXggcm91dGU=", validate=True)
    print(raw.decode("utf-8"))
    print(codecs.decode("ebg13", "rot_13"))

if __name__ == "__main__":
    main()
```

## 5. SSH 与 TLS

| 问题 | SSH | TLS |
| --- | --- | --- |
| 保护对象 | 远程登录、命令、文件传输 | 应用数据通道 |
| 服务器身份 | 主机密钥 | 证书链与主机名 |
| 客户端身份 | 密码或公钥 | 可选客户端证书 |
| 典型工具 | `ssh`、`scp`、`sftp` | `openssl s_client`、`curl` |

SSH 首次连接要核对主机密钥指纹；OpenSSH 默认要求私钥不可被组或其他用户读取，通常设为 `600`。`-i` 指定私钥，`-p` 指定端口，私钥不要外传。TLS（传输层安全）用证书链把服务器公钥绑定到主机名，客户端应验证证书链和主机名；`s_client` 是诊断工具，默认会继续即使证书验证失败，需要让错误中止握手时用 `-verify_return_error`，生产环境不要照搬这种宽松行为。`-servername` 指定 TLS 主机名（SNI），`-quiet` 减少握手输出。

```bash
ssh -i ./id_ed25519 -p 2222 learner@example.test
openssl s_client -connect example.test:443 -servername example.test -quiet
```

示例主机不可直接使用，把参数换成题面授权端点。端口枚举只在题面范围内进行；Bandit 的 `16→17` 只扫描 localhost，不要对公网扫端口。`diff -u old new` 看行级变化，`cmp` 看第一个不同字节。

## 6. 权限、脚本与 cron

`ls -l` 的前 10 个字符是类型加 owner、group、other 的 `rwx`。目录的 `x` 表示进入和遍历，`r` 表示列出名字，`w` 表示增删目录项；文件的 `x` 表示可执行。读、写、执行分别对应 4、2、1。

| 八进制 | 权限 | 常见用途 |
| --- | --- | --- |
| 7 | `rwx` | 目录或脚本所有者 |
| 6 | `rw-` | 普通可读写文件 |
| 5 | `r-x` | 目录遍历或只读执行 |
| 4 | `r--` | 只读 |
| 0 | `---` | 无权限 |

`setuid` 位显示在 owner 的 `x` 上，程序以文件所有者的 effective UID（有效用户 ID）运行；这是敏感机制，不要在共享机器创建 setuid root。脚本首行通常写 shebang（解释器声明），使用 `set -euo pipefail`，给变量加引号，用 `"$@"` 转发参数，再按需 `chmod +x`。

cron（定时任务调度器）的五个字段依次是分、时、日、月、周；`/etc/cron.d` 还多一个 user 字段。`*` 表示任意，`,` 表示列表，`-` 表示范围，`/` 表示步长。cron 的 PATH 很短，脚本要用绝对路径、先 `cd` 到确定目录、记录日志，并用 `flock` 加锁防止重叠。

```bash
#!/usr/bin/env bash
set -euo pipefail

for n in 0 1 2; do
    printf 'try %04d\n' "$n"
done
```

这不是完整爆破脚本，只演示零填充和循环边界。穷举只对授权目标进行：先手工完成一次交互，再写循环；限定 0000–9999、设置超时、复用连接并记录结果。

## 7. Git 的对象与历史

Git 保存的是快照：blob 存文件内容，tree 存目录，commit 存快照、父提交和元数据，tag 给对象起名。branch 是可移动引用，`HEAD` 指向当前分支或提交，remote 指向另一个仓库。

| 目标 | 命令 | 观察 |
| --- | --- | --- |
| 当前状态 | `git status` | 工作树与暂存区 |
| 历史 | `git log --oneline --all --graph --decorate` | 提交、分支、标签 |
| 某版本文件 | `git show REV:path` | 历史内容 |
| 差异 | `git diff REV -- path` | 指定版本的变化 |
| 引用 | `git branch -a`、`git tag -n` | 本地分支、远程分支、标签 |
| 远端 | `git remote -v` | 仓库 URL |

当前文件没有线索时，查提交历史、其他分支、标签和远端引用；`git log -p --all -- path` 显示差异。推送前先看 `git status` 和 `git diff`，只提交题面要求的文件，不强制推送，不把密码写进 URL 或提交。

```bash
git clone ssh://git@example.test:2222/srv/repo.git
git log --oneline --all --decorate
git show HEAD:README.md
```

## 8. Bandit 分组练习

以下 12 组覆盖 `0→1` 到 `32→33`。主题来自官方 Level Goal 的摘要，不是通关步骤；官方没有指定对象的关卡，只写训练范围，不替题目补细节。先修不满足时，回到对应小节或下表的 Linux Luminarium 模块。

| 不熟的主题 | Linux Luminarium 模块 |
| --- | --- |
| 路径、参数、基本命令 | `Pondering Paths`、`Comprehending Commands` |
| 通配与特殊文件名 | `File Globbing` |
| 管道与重定向 | `Practicing Piping` |
| 用户与权限 | `Untangling Users`、`Perceiving Permissions` |
| 进程与作业 | `Processes and Jobs` |
| 变量与命令链 | `Shell Variables`、`Chaining Commands` |

### `0→1` 连接与读取

**官方主题**：SSH 登录，读取 home 下的 `readme`。

- **先修**：能打开终端。
- **练习范围**：核对主机、端口、用户名；确认主机密钥；用 `pwd`、`ls -la` 定位文件；把连接参数记入私有笔记。
- **提示**：① 连接失败先分域名解析、端口、认证；② 登录后先看当前目录；③ 读取前用 `file` 确认类型。
- **掌握标准**：能解释 `ssh -p` 的作用；能区分 home 与 `/`；能复述流程且不公开密码。

### `1→4` 特殊文件名与隐藏项（含 1→2、2→3、3→4）

**官方主题**：以 `-` 开头的文件名；含空格的文件名；`inhere` 中的隐藏文件。

- **先修**：`ls`、`cd`、`cat` 和相对路径。
- **练习范围**：选项与操作数的边界、`--`、`./`、引号、`ls -a`。
- **提示**：① 命令把名字当成选项了吗；② 空格处是一个参数还是两个；③ `ls` 默认不显示点文件。
- **掌握标准**：能对任意怪异文件名构造安全的读取命令；能解释 shell 展开发生在程序启动之前。

### `4→7` 文件识别与 find（含 4→5、5→6、6→7）

**官方主题**：`inhere` 中唯一人类可读的文件；1033 字节、人类可读且不可执行；全服务器上属主、属组和 33 字节。

- **先修**：`ls -l`、文件路径。
- **练习范围**：`file`；`find` 的起点、测试和动作；`-size`、`-user`、`-group`、`! -executable`；`2>/dev/null`；`-exec`。
- **提示**：① 不要靠扩展名；② 把自然语言属性逐个翻译成测试；③ 全盘查找从 `/` 开始，并单独处理权限错误。
- **掌握标准**：能写出并解释一条 `find` 表达式；能说明 `-size` 的单位；能判断权限错误是否影响结果。

### `7→10` 文本筛选与管道（含 7→8、8→9、9→10）

**官方主题**：`millionth` 邻近的行；全文件只出现一次的行；多个 `=` 前的可打印字符串。

- **先修**：`cat`、`grep` 和管道。
- **练习范围**：`grep`、`sort`、`uniq -c`、`strings`、`|`；行与字段的区别。
- **提示**：① 先用关键词缩小范围；② 计数前先排序；③ 二进制文件先用 `strings` 提取可打印串。
- **掌握标准**：能解释 `sort | uniq -c` 为什么不能省 `sort`；能逐段说明管道的输入输出；知道 stderr 不会自动进入管道。

### `10→13` 编码与压缩（含 10→11、11→12、12→13）

**官方主题**：Base64；ROT13；hexdump 与反复压缩。

- **先修**：管道、`file`、基础 Python。
- **练习范围**：`base64 -d`、`tr`、`xxd -r`、`gzip -dc`、`bzip2 -dc`、`tar -tf`；魔数与临时目录。
- **提示**：① 先看字符集和文件头；② 解码或解压输出到新文件；③ 每层结束后重新 `file`。
- **掌握标准**：能区分编码、压缩和加密；能保留可重复的解包记录；能解释 ROT13 为什么不是加密。

### `13→18` 密钥、TLS 与差异（含 13→14、14→15、15→16、16→17、17→18）

**官方主题**：私钥登录；向 localhost:30000 提交；30001 的 TLS；31000–32000 中找 TLS 服务；两文件差异。

- **先修**：SSH 基础、TCP 端口、管道。
- **练习范围**：`ssh -i`、私钥权限、`nc`、`openssl s_client`、`diff`；只在题面 localhost 范围枚举。
- **提示**：① 先读 SSH 报错；② 先证明明文 TCP 能通，再试 TLS 握手；③ `diff` 只关注唯一变化。
- **掌握标准**：能解释 SSH 与 TLS 各自保护什么；能判断 TLS 握手是否成功；能读懂 `diff` 输出。

### `18→21` 初始化、setuid 与进程协作（含 18→19、19→20、20→21）

**官方主题**：`.bashrc` 导致登录后退出；setuid 二进制；setuid 网络客户端与本地监听。

- **先修**：shell 启动、权限位、进程。
- **练习范围**：交互与非交互 shell、rc 文件、`id`、real UID（真实用户 ID）与 effective UID、`setuid`、`nc -l`、后台作业。
- **提示**：① 登录时自动执行了什么；② 非交互命令是否绕开交互初始化；③ 谁的身份在读文件；④ 先启动监听，再运行客户端。
- **掌握标准**：能解释三种 shell 启动方式的初始化差异；能区分 real UID 与 effective UID；能协调两个进程并清理。

### `21→25` cron 与脚本（含 21→22、22→23、23→24、24→25）

**官方主题**：`/etc/cron.d` 的定时任务；阅读脚本；写第一个脚本；4 位 PIN 穷举。

- **先修**：变量、引号、循环、权限。
- **练习范围**：cron 字段与 user 字段、shebang、`set -euo pipefail`、`printf`、`seq`、超时、TCP 交互、0000–9999。
- **提示**：① 先读 cron 行，再读它调用的脚本；② 手动成功而 cron 失败时查 PATH、工作目录和解释器；③ 先手工完成一次交互，再写循环；④ 限制次数、超时和速率。
- **掌握标准**：能解释 cron 字段；能写可重复脚本；能说明穷举的边界与清理方式。

### `25→27` 受限 shell（含 25→26、26→27）

**官方主题**：bandit26 的登录 shell 不是 `/bin/bash`；获得 shell 后取密码。

- **先修**：登录 shell、终端、作业控制。
- **练习范围**：`/etc/passwd` 的 shell 字段、分页器与编辑器的交互、终端尺寸、`exec`。
- **提示**：① 先确认登录后运行的是哪个程序；② 观察它的交互键；③ 分页器和编辑器常能启动子进程；④ 只在该游戏会话内操作。
- **掌握标准**：能区分登录 shell 与普通程序；能解释受限界面不是安全边界；能恢复被弄乱的终端。

### `27→29` Git 工作树与历史（含 27→28、28→29）

**官方主题**：两个 Git 仓库任务；官方主要给仓库位置和“找密码”，没有指定检查对象。

- **先修**：SSH、文件、管道。
- **练习范围**：`git clone`、`status`、`log`、`show`、`diff`、`remote`；工作树、暂存区、提交。
- **提示**：① 先看工作树；② 当前文件没有线索就看提交历史；③ `git log -p` 显示差异；④ 不要修改远端。
- **掌握标准**：能解释工作树、暂存区、提交；能定位某文件的历史版本；能复述 SSH 仓库 URL 的结构。

### `29→32` 引用、对象与推送（含 29→30、30→31、31→32）

**官方主题**：三个 Git 仓库任务；官方主要给仓库与目标。

- **先修**：Git 基础。
- **练习范围**：分支、标签、`HEAD`、`git branch -a`、`git tag -n`、`git log --all`、对象类型、`add`、`commit`、`push`。
- **提示**：① 当前分支不是全部；② 标签和远端引用也指向提交；③ 提交前看 `status` 和 `diff`；④ 只提交题面要求的文件。
- **掌握标准**：能解释 branch、tag、HEAD、remote 的区别；能从引用找到提交；能完成一次最小推送。

### `32→33` 环境与逃逸

**官方主题**：最后一次 escape。

- **先修**：变量、`PATH`、`exec`。
- **练习范围**：异常 shell、`$0`、环境变量、内置命令、受限命令集。
- **提示**：① 先看提示符和 `$0`；② 用 `env` 看环境；③ 检查哪些命令是内置；④ 退出前恢复终端。
- **掌握标准**：能解释受限 shell 为什么不是沙箱；能说明 `$0` 与 `exec` 的作用；不在真实系统尝试逃逸。

## 9. 自测

### 自测 1：参数边界

`cat -notes` 可能失败在哪里？给出两种不改变文件名的读取方式。

??? tip "提示"

    以 `-` 开头的参数可能被当作选项。用 `./-notes` 明确它是路径，或在命令支持时用 `--` 结束选项，再写 `-notes`。

### 自测 2：错误流

`prog | grep error` 为什么可能漏掉错误？怎样让 stderr 进入管道？

??? tip "提示"

    管道只连接 stdout。把 stderr 复制到 stdout 后再接管道，例如 `prog 2>&1 | grep error`；`2>&1` 要放在 `|` 前。

### 自测 3：查找单位

`find . -size 1033c` 与 `find . -size 1033` 有什么区别？

??? tip "提示"

    `c` 表示字节；不加后缀时默认按 512 字节块计算并向上取整。要找精确 1033 字节的文件，必须写 `c`。

### 自测 4：计数前提

为什么 `uniq -c` 前通常要先 `sort`？

??? tip "提示"

    `uniq` 只合并相邻的重复行。先排序让相同行相邻，计数才是全文件的出现次数。

### 自测 5：身份与调度

setuid 程序的 effective UID 是什么？cron 脚本手动能跑、定时失败时先查什么？

??? tip "提示"

    setuid 程序以文件所有者的 effective UID 运行，所以它能访问当前用户无权访问的资源；这也是它危险的原因。cron 失败先查 PATH、工作目录、解释器路径和日志，定时环境通常比交互 shell 精简。

完成这条路线后，回到[字节、编码与端序](bytes-encoding.md)处理二进制，按[解题方法](../guide/methodology.md)记录证据；所有扫描和爆破只在[合法边界与实验安全](../guide/lab-safety.md)允许的范围内进行。

## Reference

- [OverTheWire Bandit](https://overthewire.org/wargames/bandit/)：官方关卡说明、连接信息与命令提示。
- [pwn.college Linux Luminarium](https://pwn.college/linux-luminarium/)：Linux 命令行模块与练习。
- [OpenSSH Manual](https://www.openssh.org/manual.html)：`ssh`、`sshd` 与密钥管理手册。
- [OpenSSL `s_client`](https://docs.openssl.org/master/man1/openssl-s_client/)：TLS 诊断客户端选项与证书验证行为。
- [GNU Findutils Manual](https://www.gnu.org/software/findutils/manual/find.html)：`find` 表达式、`-size` 单位与文件测试。
- [Pro Git](https://git-scm.com/book/en/v2)：Git 基础、分支、引用与内部对象。
- [RFC 8446 · TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446)：TLS 1.3 的协议目标与握手。
