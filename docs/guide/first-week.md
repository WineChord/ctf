# 最初十四天：零基础的第一道题

这是一份 14 天、每天 60–90 分钟的起步计划。目标是建立练习习惯：看懂终端反馈、用最小命令验证假设、把结果留在笔记里。完成后应能独立登录 Bandit，走完 0→1 到 16→17，理解 pwn.college 的 Start Here，并在 CyLab 的入门路径上完成第一批练习。

平台入口与规则以当前官方页面为准。下面的步骤用于练习环境。开始前请读[合法边界与实验安全](lab-safety.md)和[工具与工作台](tooling.md)。

## 先定三条边界

1. **只操作练习目标**：平台实例只用于学习，不扫描范围外地址。
2. **不公开凭据与 flag**：从练习服务取得的 flag、关卡密码和私钥保存在自己的私有记录中；pwn.college 挑战的完整解答不公开发布。
3. **不把工具数量当成能力**：不需要预装整套 Kali Linux，缺什么再装什么。

## 共同准备

### 工作目录与记录

先建一个普通目录，不把它初始化成公开仓库：

```bash
mkdir -p ~/ctf-lab/notes ~/ctf-lab/work
cd ~/ctf-lab
printf 'first line\n' > work/sample.txt
cat work/sample.txt
```

`pwd` 显示工作目录，`~` 是家目录，`cd` 改变目录。终端是输入输出窗口，Shell 解释命令。用 `Tab` 补全路径，`↑` 取回历史，`Ctrl-C` 中断等待输入的命令。笔记写关卡、命令、观察和结论；需要继续登录的凭据另存到自己的私有记录。

### 终端、SSH 与端口

SSH 是加密远程登录协议；端口区分同一主机上的服务。Bandit 入口是主机 `bandit.labs.overthewire.org`、端口 `2220`、用户名 `bandit0`：

```bash
ssh -p 2220 bandit0@bandit.labs.overthewire.org
```

官方 Level 0 的初始用户名和口令均为 `bandit0`。首次连接核对官方连接信息和主机密钥；域名正确本身不能替代密钥验证。输入口令时屏幕不回显；看到 `bandit0@bandit:~$` 一类提示符即已登录，`exit` 退出。官方说明密码不会自动保存，也可能变化；需要记录就用密码管理器或仓库外私有文件，下一关凭据只用于登录下一关。

### Mac 与 Linux 的最小差别

| 项目 | macOS | Linux |
| --- | --- | --- |
| 终端 | Terminal.app | 发行版终端 |
| SSH | 通常自带 `ssh` | 可能需装 `openssh-client` |
| Python | `python3` 可能由 Xcode Command Line Tools 提供；缺失时运行 `xcode-select --install` | 多数发行版有 `python3`；建虚拟环境可能需 `python3-venv` |
| Base64（可打印编码） | 旧版本可能只认 `base64 -D`，新版本也支持 `-d` | 通常使用 `base64 -d` |
| 校验工具 | 可用 `shasum -a 256` | 常用 `sha256sum` |

Windows 可在 WSL2 的 Linux 终端中按 Linux 一列操作。安装时只补缺少的客户端或解释器，不必更换发行版。

### 环境故障分支

| 现象 | 含义与处理 |
| --- | --- |
| `command not found` | 命令不在 `PATH` 或未安装；用 `command -v ssh` 确认，只补缺少的包 |
| `Connection timed out` | 网络或防火墙可能拦截 2220；换网络，仍不通查官方入口 |
| `Connection refused` | 端口未监听或入口已变；核对官方页面，不要反复重试 |
| `Permission denied` | 认证失败；确认用户名、端口和口令，不是网络故障 |
| 主机密钥变更警告 | 不要直接输 `yes`；确认平台换钥后，只删对应旧记录 |
| `Broken pipe` | 虚拟机 NAT 可能有影响；试 `ssh -o IPQoS=throughput ...`，官方也建议改 Bridged |
| 终端乱码 | 可能误读二进制；输入 `reset`，下次先 `file` |
| 虚拟环境创建失败 | macOS 安装受支持的 Python 3；Debian/Ubuntu 补 `python3-venv` |

平台页面打不开时检查弹窗与页面连接，换浏览器；不要共享账号或粘贴凭据。

## 十四天安排

### Day 1（60 分钟）：终端与工作目录

**开始前**：打开终端，准备 60 分钟；确认 `ssh -V` 和 `python3 --version` 有输出。

**具体操作**：运行 `pwd`、`ls -la`、`cd ~/ctf-lab`；用 `printf` 写入 `work/sample.txt`，再用 `cat`、`wc -c`、`cp`、`mv` 操作它；运行 `python3 -c 'print("ok")'`，并打开 `man ls` 练习翻页。

**预期观察**：`pwd` 显示绝对路径；`cat` 回显内容；`wc -c` 给出字节数；`python3` 打印 `ok`；`man` 用 `q` 退出。

**完成标准**：能独立创建、读取、复制、改名，说清绝对路径与相对路径的区别。

**卡住补救**：先用 `command -v` 判断命令是否存在；`python3` 缺失时，macOS 安装受支持的 Python 3，Linux 用包管理器，不用 `sudo` 运行陌生脚本。

### Day 2（60 分钟）：SSH 登录与 Bandit 0→1

**开始前**：完成 Day 1；打开 Level 0 和 Level 1 页面；笔记位置不公开。

**具体操作**：运行下面的命令，从官方 Level 0 页面取得初始口令并输入；登录后运行 `pwd`、`ls -la`、`cat readme`，把凭据另存到私有记录，再 `exit`，用下一关凭据登录 `bandit1`。

```bash
ssh -p 2220 bandit0@bandit.labs.overthewire.org
```

**预期观察**：提示符变为 `bandit0@bandit`；`readme` 是家目录中的普通文件；输入口令时没有回显；`exit` 关闭连接。

**完成标准**：能独立完成两次 SSH 登录，解释 `-p 2220` 指定端口，并知道凭据放在哪里。

**卡住补救**：`Permission denied` 先查用户名、端口和口令，不要反复试错；`Connection timed out` 查网络；主机密钥变更按故障表处理，不要清空整个 `known_hosts`。

### Day 3（75 分钟）：短横线、空格与 CyLab 入口

**开始前**：在 `bandit1`，读 Level 2 和 Level 3 的目标，准备注册 CyLab。截至 2026-12-07，picoCTF 已迁到 CyLab；旧题需在 [Library](https://learn.cylabacademy.org/library) 搜索，不能凭旧 URL 判断可用性。

**具体操作**：运行 `ls -la`，用 `cat ./-` 读取名为 `-` 的文件；登录 `bandit2`，用 `cat -- '--spaces in this filename--'` 读取带空格的文件名；到 [Learners 页面](https://cylabacademy.org/learners.html) 注册并验证邮箱，在 Learning Paths 查找 **Beginner’s Guide to the Challenge Library**，尝试第一个小任务，提示逐条打开。

**预期观察**：`cat -` 等待标准输入；不加引号的文件名被拆成多个参数并报“文件不存在”；CyLab 路径含阅读材料和分级挑战。

**完成标准**：能登录 `bandit3`；能解释 `./`、`--` 和引号各解决什么问题；CyLab 账号已验证，入门路径已打开。

**卡住补救**：`cat -` 停住按 `Ctrl-C`；文件名报错先用 `ls -la` 看清名称；验证邮件没到先查垃圾邮件。

### Day 4（75 分钟）：隐藏文件与文件类型

**开始前**：在 `bandit3`，读 Level 4 的目标；知道 `file` 根据内容判断文件类型。

**具体操作**：运行 `ls -la inhere`，找到点文件并 `cat`；登录 `bandit4`，进入 `inhere`，运行 `file ./*`，读取标为 `ASCII text` 一类的文件。文件名以 `-` 开头时写成 `./文件名`。

**预期观察**：`ls` 不显示点文件，`ls -la` 才显示；`file` 把“数据”和“文本”分开；直接读二进制可能使终端乱码。

**完成标准**：能登录 `bandit5`；能独立找到隐藏文件和可读文件，并解释“扩展名不等于真实类型”。

**卡住补救**：终端乱码输入 `reset`；缺 `file` 就安装；未知二进制先 `file`，不要直接执行。

### Day 5（90 分钟）：find 组合条件与 pwn.college Start Here

**开始前**：在 `bandit5`，读 Level 5 的目标；注册 pwn.college 并读规则。pwn 题目用于课程评分，平台不希望公开完整题解、通关视频或直播；公开只写操作，记录私有。

**具体操作**：在 `inhere` 运行 `find . -type f -size 1033c ! -executable`，逐个用 `file` 确认后读取；登录 pwn，打开 Dojos 中的 **Start Here**，读“Using the Dojo”，启动终端，运行 `id`，重启一次并找到帮助；按页面标识完成必做项，Optional 项可跳过，flag 只在网页提交。

**预期观察**：`find` 返回少量路径；浏览器终端可用；重启会重置实例。

**完成标准**：能登录 `bandit6`；完成 Start Here 的必做部分；知道工作区、重启和提交 flag 的位置；没有公开 flag 或答案。

**卡住补救**：`find` 权限错误重定向到 `/dev/null`，但不丢掉结果；页面打不开时检查弹窗和页面连接；不共享账号，不公开求答案。

### Day 6（70 分钟）：所有权、大小与 grep

**开始前**：在 `bandit6`，读 Level 6 和 Level 7 的目标。

**具体操作**：运行 `find / -type f -user bandit7 -group bandit6 -size 33c 2>/dev/null`，读取找到的路径；登录 `bandit7`，用 `grep millionth data.txt` 定位关键词；再用下一关凭据登录 `bandit8`。

**预期观察**：不加 `2>/dev/null` 会看到大量权限错误；`find` 最终只给出很少路径；`grep` 只回显匹配行。

**完成标准**：能登录 `bandit8`；能解释 `-user`、`-group`、`-size 33c` 和 `2>/dev/null` 的作用。

**卡住补救**：路径有空格时加引号；`grep` 没结果先 `pwd` 和 `ls -l`；`find /` 慢就等，不扫描题目范围外的机器。

### Day 7（80 分钟）：管道、可打印字符串与 CyLab 第一题

**开始前**：在 `bandit8`，读 Level 8 和 Level 9 的目标；留 20 分钟给 CyLab。

**具体操作**：运行 `sort data.txt | uniq -u`，登录 `bandit9`；运行 `strings data.txt | grep '='`，登录 `bandit10`；在 CyLab 完成一个 General Skills 小任务，提示逐条打开，只记“观察—假设—命令—结果”。

**预期观察**：`sort` 让相同行相邻，`uniq -u` 才有稳定结果；`strings` 跳过大部分不可打印字节；CyLab 提示逐条展开。

**完成标准**：能登录 `bandit10`；能解释管道 `|`；CyLab 至少完成一个任务或留下清楚的卡点记录。

**卡住补救**：`uniq` 结果不对先检查 `sort`；缺 `strings` 就安装；搜不到 CyLab 路径时在 Library 搜完整名称，不根据旧 picoCTF 链接猜题号。

### Day 8（75 分钟）：Python 的 str/bytes 与 Base64

**开始前**：在本地终端 `cd ~/ctf-lab`，确认 `python3 --version` 有输出；Bandit 留在 `bandit10`；先读[字节、编码与端序](../fundamentals/bytes-encoding.md)。

**具体操作**：运行 `python3 -m venv .venv` 和 `source .venv/bin/activate`，在解释器里试 `"CTF".encode()`、`.hex()`、`bytes.fromhex()`；把代码保存为 `work/bytes_demo.py` 并运行；回到 `bandit10` 运行 `base64 -d data.txt` 并登录 `bandit11`，旧 macOS 用 `base64 -D`。

```python
from base64 import b64decode

def main() -> None:
    encoded = "Q1RGIHN0YXJ0Cg=="
    raw = b64decode(encoded, validate=True)
    print(f"bytes: {len(raw)}")
    print(f"hex: {raw.hex(' ')}")
    print(f"text: {raw.decode('ascii').rstrip()}")

if __name__ == "__main__":
    main()
```

**预期观察**：脚本输出 10 个字节、十六进制 `43 54 46 20 73 74 61 72 74 0a` 和 `CTF start`；Base64 解码结果是可读文本。

**完成标准**：能登录 `bandit11`；能说清 `str` 与 `bytes`、编码与解码的区别，并解释 Base64 为什么不是加密。

**卡住补救**：`venv` 失败按故障表补组件；`b64decode` 报错检查完整字符串和填充符 `=`；不用 `errors="ignore"` 掩盖错误。

### Day 9（90 分钟）：ROT13 与多层压缩

**开始前**：在 `bandit11`，读 Level 11 和 Level 12 的目标；知道 `xxd` 可还原十六进制转储。

**具体操作**：用 `tr 'A-Za-z' 'N-ZA-Mn-za-m' < data.txt` 做字母位移，登录 `bandit12`；运行 `tmp=$(mktemp -d)`、`cp data.txt "$tmp"`、`cd "$tmp"`、`xxd -r data.txt > layer.bin`、`file layer.bin`；按 `file` 结果逐层用 `gzip -dc`、`bzip2 -dc` 或 `tar -xf` 解压，输出到新文件，直到出现可读文本。

**预期观察**：`tr` 把字母换成相隔 13 位后的字母；`xxd -r` 把十六进制文本还原为二进制；`file` 连续给出 gzip、bzip2、tar 等不同结果。

**完成标准**：能登录 `bandit13`；能画出从 hexdump 到文本的层次，并说明每层为何重新 `file`。

**卡住补救**：缺 `xxd` 就安装包含它的软件包；解压报错先看 `file`；不要覆盖唯一原始副本，临时目录用完再清理。

### Day 10（75 分钟）：SSH 私钥与文件权限

**开始前**：在 `bandit13`，读 Level 13 的目标；`ssh -V` 正常；私钥不能上传、提交或发送。

**具体操作**：用 `ls -la` 找到私钥，运行 `chmod 600 私钥文件名`；运行 `ssh -i 私钥文件名 -p 2220 bandit14@localhost`；登录后用 `id` 确认身份，按官方说明读取本关凭据，不打印私钥。

**预期观察**：权限过宽时 SSH 拒绝使用私钥；修正后可以登录；`id` 显示 `bandit14`。

**完成标准**：能用私钥登录 `bandit14`；能解释公私钥分工和权限限制。

**卡住补救**：`bad permissions` 用 `chmod 600` 收紧；`Permission denied (publickey)` 检查路径和用户名；`localhost` 主机密钥警告先确认目标，再只处理对应条目。

### Day 11（70 分钟）：localhost、TCP 端口与 nc

**开始前**：在 `bandit14`，读 Level 14 的目标；知道 `localhost` 指当前机器。

**具体操作**：运行 `nc -vz localhost 30000` 确认服务；运行 `nc localhost 30000`，按提示发送当前关卡凭据；用它登录 `bandit15`，不公开返回内容。

**预期观察**：`-vz` 只探测连接；真正连接后服务等待输入；服务可能回显发送内容。

**完成标准**：能登录 `bandit15`；能解释 `localhost`、端口和发送数据的区别。

**卡住补救**：`nc` 不存在或参数不同，先查 `man nc`，不同实现可能叫 `ncat` 或 `netcat`；`Connection refused` 说明端口无服务，不扫描范围外地址。

### Day 12（75 分钟）：TLS 与 openssl s_client

**开始前**：在 `bandit15`，读 Level 15 的目标；TLS 为连接提供加密；身份验证是否成立还取决于证书与主机名校验。

**具体操作**：运行 `openssl s_client -connect localhost:30001`，握手后输入当前关卡凭据；遇到 `DONE`、`RENEGOTIATING` 或 `KEYUPDATE` 时，按 `man` 的 CONNECTED COMMANDS 退出；取得下一关凭据后登录 `bandit16`。

**预期观察**：先显示证书和握手信息，随后才出现服务交互；握手成功不等于服务可信。

**完成标准**：能登录 `bandit16`；能区分明文 TCP 与 TLS，并解释 `s_client` 不判断服务可信。

**卡住补救**：缺 `openssl` 就安装客户端；连接拒绝先确认端口；握手警告不等于失败，先读完整错误，不盲目加“跳过验证”参数。

### Day 13（90 分钟）：端口范围、服务识别与 16→17

**开始前**：在 `bandit16`，读 Level 16 的目标；只扫描 `localhost` 的 31000–32000。

**具体操作**：有 `nmap` 时运行 `nmap -p 31000-32000 localhost`；没有就用 `nc -vz` 逐个探测，或只装 `nmap`。对开放端口先用 `openssl s_client -connect localhost:端口` 判断 TLS，失败再用 `nc localhost 端口`；向每个服务发送当前关卡凭据，只有一个返回下一关凭据。登录 `bandit17`，记录端口、是否 TLS 和响应差异，不记凭据。

**预期观察**：范围内有多个开放端口；TLS 服务在握手阶段有响应，明文服务直接等待输入；有的服务只回显内容。

**完成标准**：能登录 `bandit17`；能解释端口扫描、服务识别和协议判断，且未越界。

**卡住补救**：缺 `nmap` 就查包管理器或用 `nc` 循环；`s_client` 卡住就退出换明文；开放端口不等于有漏洞。

### Day 14（75 分钟）：复现、CyLab 与 pwn.college 收尾

**开始前**：已完成到 `bandit17`；整理笔记；CyLab 和 pwn 可登录。

**具体操作**：关掉 SSH，选一关凭记忆复现，先不看笔记；在 CyLab 再做一题，提示逐条使用；到 pwn 检查 Start Here 的必做项，时间允许再做 Optional；完成自测。

**预期观察**：能说清关键步骤，遇到具体知识缺口再查资料；平台进度页面能反映完成状态。

**完成标准**：独立复现至少一关；能用自己的话说明 SSH、`find`、管道、Base64、TLS 和端口探测；公开记录中没有凭据或完整题解。

**卡住补救**：复现失败只补一个缺失概念；平台不可用时改做本地 Python 字节练习；不分享账号、不抄答案。

## 自测

1. 终端、Shell 和工作目录分别是什么？
2. 为什么 `cat -` 可能停住，而 `cat ./-` 不会？
3. `sort data.txt | uniq -u` 中，`|` 与 `sort` 各做什么？
4. Base64 能隐藏秘密吗？为什么？
5. SSH 私钥文件的权限为什么会影响登录？
6. `openssl s_client` 握手成功说明了什么，不能说明什么？
7. 公开 pwn.college 学习记录时，哪些内容不能出现？

??? tip "提示"

    1. 终端是输入输出界面，Shell 解释命令，工作目录是相对路径的起点。
    2. `-` 常被解释为标准输入；`./` 指向当前目录文件。
    3. `|` 传输出；`sort` 先排序，`uniq` 才能去掉相邻重复。
    4. 不能；Base64 没有密钥，只是可打印编码。
    5. SSH 拒绝过宽权限，防止他人读取；私钥不能上传或提交。
    6. 能建立 TLS 会话；不证明服务可信、逻辑安全或 flag 有效。
    7. 真实 flag、密码、私钥、pwn.college 挑战的完整题解。

完成这十四天后，继续在 CyLab 的入门路径里选一个小方向，或按[学习路线](roadmap.md)进入共同基础。每学一个新工具，都回到三个问题：它观察什么、它修改什么、它的输出能证明到什么程度。

## Reference

- [OverTheWire: Bandit](https://overthewire.org/wargames/bandit/)：关卡目标、入口与官方提示。
- [OverTheWire: Rules](https://overthewire.org/rules/)：禁止公开凭据与破坏他人练习的规则。
- [pwn.college](https://pwn.college/)：平台规则、Dojos 与课程定位。
- [pwn.college: Start Here](https://pwn.college/welcome/)：浏览器终端、工作区、重启与帮助入口。
- [CyLab Security Academy: Learners](https://cylabacademy.org/learners.html)：账号、学习路径与练习空间。
- [CyLab Security Academy: Get Started](https://learn.cylabacademy.org/get-started)：挑战、学习路径与平台结构。
- [Python Documentation: base64](https://docs.python.org/3/library/base64.html)：Base64 编解码接口与错误处理。
