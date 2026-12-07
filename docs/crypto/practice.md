# 密码学连续题单：共同基础与专项训练

按 CryptoHack 官方课程目录练习，先完成编码、数论和 RSA 基础，再选择对称密码、更多数论或密钥交换。下面按 55 个条目列出题名、入口、目的和阶段自测；先自己尝试，再按提示逐步推进。

## 路线总览

| 阶段 | 题组 | 题量 | 性质 | 进入条件 |
| --- | --- | --- | --- | --- |
| A | Intro 10 题 | 10 | 共同基础 | 能运行 Python |
| B | General 两题 | 2 | 共同基础 | 完成 A |
| C | Modular 前 5 题 | 5 | 共同基础 | 完成 A |
| D | RSA 11 题 | 11 | 共同基础 | 完成 C |
| E | Modular 后 6 题 | 6 | 专项加练 | 完成 C |
| F | AES 14 题 | 14 | 专项 | 完成 A；建议完成 C |
| G | DH 7 题 | 7 | 专项 | 完成 C；AES 基础有帮助 |

前四段共 28 题，构成共同基础；后三段共 27 题，是三个专项分支。AES 与 RSA 互不依赖，DH 也不要求先做完 RSA。主线可以按 A → B → C → D 前进，E、F、G 再按目标选择；准备继续学椭圆曲线时，E 的优先级更高。

## 共同基础 A：Intro 10 题

**先修**：会运行 Python 3，理解变量、循环、函数和字节串。Hex 与 Base64 会在本组学习。建议先读 [Python 解题工作台](../fundamentals/python.md)和[字节、编码与端序](../fundamentals/bytes-encoding.md)。

**题单**：

| 原名 | 目的 |
| --- | --- |
| [Finding Flags](https://cryptohack.org/challenges/fflags/) | 熟悉题面、flag 格式与提交流程。 |
| [Great Snakes](https://cryptohack.org/challenges/nc-intro/) | 运行附件脚本，确认本地输出。 |
| [ASCII](https://cryptohack.org/challenges/enc1/) | 用码点与字符互转表示文本。 |
| [Hex](https://cryptohack.org/challenges/enc2/) | 在字节与十六进制之间往返。 |
| [Base64](https://cryptohack.org/challenges/enc3/) | 识别 Base64 字母表与填充。 |
| [Bytes and Big Integers](https://cryptohack.org/challenges/enc4/) | 把大端字节串解释为大整数，为 RSA 做准备。 |
| [XOR Starter](https://cryptohack.org/challenges/xor0/) | 按位异或（XOR，相同为 0、不同为 1）与字节级异或。 |
| [XOR Properties](https://cryptohack.org/challenges/xor1/) | 用交换律、结合律和自反性化简多层 XOR。 |
| [Favourite byte](https://cryptohack.org/challenges/xorkey0/) | 枚举单字节密钥，用格式或可打印性筛选。 |
| [You either know, XOR you don't](https://cryptohack.org/challenges/xorkey1/) | 用已知明文前缀恢复重复密钥的前缀。 |

!!! note "课程目录与类目页的差别"

    官方 Introduction 课程的 Contents 是上面 10 行；Introduction 类目另列 [Network Attacks](https://cryptohack.org/challenges/nc-intro-2/)，不计入这 10 题。做 B、F、G 的交互题前，先完成它或确认自己会用 socket 发送 JSON。

**目的**：把“看题面 → 处理字节 → 写脚本 → 验证 → 提交”串成最短闭环，同时建立“编码不是加密”的边界感。

**验收**：

- 能只靠本地脚本完成 ASCII、Hex、Base64、整数与 XOR 五类转换，并为每一步加断言或往返检查。
- 对单字节密钥和重复密钥题，能写出候选筛选条件，不靠肉眼逐个猜。
- 能保存输入、转换过程和验证结果，并将完成方式记录为独立、提示或题解复现。

**难度跳跃**：官方分值约 2 到 30 分。前五题是热身；从 Bytes and Big Integers 开始，要跨过“文本、字节、整数”三层的表示差异；最后两题开始出现密钥枚举和已知明文推理。

## 共同基础 B：General 两题

**先修**：完成 Intro 10 题；会用 socket（套接字）或 pwntools 收发 JSON（一种文本数据格式）；能用 Pillow（Python 图像库）读取 PNG 的 RGB 像素；知道文件头和像素数据是两层。

**题单**：

| 原名 | 目的 |
| --- | --- |
| [Encoding Challenge](https://cryptohack.org/challenges/enc_interactive/) | 在 100 轮 JSON 交互中识别编码类型并自动应答，练习循环、超时和失败重试。 |
| [Lemur XOR](https://cryptohack.org/challenges/xorimg1/) | 对两张 PNG 的 RGB 像素做同密钥 XOR，区分图像容器与像素负载。 |

**目的**：从单次脚本升级到有状态的自动化，并避免把所有二进制数据都当成同一种“字节流”。

**验收**：

- Encoding Challenge 的脚本能稳定跑完 100 轮；失败时记录轮次和类型，不把真实 flag 写进公开文件。
- Lemur XOR 的输出 PNG 能正常打开且尺寸一致；能说明为什么不能直接 XOR 整个 PNG 文件。
- 两题各留一页短笔记，写清输入、变换、验证和至少一个失败原因。

**难度跳跃**：两题都是 40 分，难度主要来自工程细节。Encoding Challenge 的跳跃是 100 次交互和协议解析；Lemur XOR 的跳跃是像素解码与容器格式，而不是 XOR 公式本身。

## 共同基础 C：Modular 前 5 题

**先修**：会整数除法与取余，能写 Python 函数和循环；不需要抽象代数基础。

**题单**：

| 原名 | 目的 |
| --- | --- |
| [Greatest Common Divisor](https://cryptohack.org/challenges/gcd/) | 用欧几里得算法求最大公约数。 |
| [Extended GCD](https://cryptohack.org/challenges/egcd/) | 构造裴蜀系数（Bézout coefficients），理解模逆元的存在条件。 |
| [Modular Arithmetic 1](https://cryptohack.org/challenges/ma0/) | 掌握同余、余数与非负代表元。 |
| [Modular Arithmetic 2](https://cryptohack.org/challenges/ma1/) | 用费马小定理处理素数模下的幂。 |
| [Modular Inverting](https://cryptohack.org/challenges/mdiv/) | 求 $a^{-1}\bmod p$，并知道 $\gcd(a,p)\ne1$ 时无逆元。 |

**目的**：把 RSA 需要的五件工具练到能默写：gcd、扩展 gcd、同余、费马小定理、模逆元。

裴蜀系数是满足 $ax+by=\gcd(a,b)$ 的整数 $x,y$；扩展 gcd 会一并求出它们。

**验收**：

- 手写 `gcd` 与扩展 gcd，返回 $(g,x,y)$，并断言 $ax+by=g$。
- 对至少 10 组小整数，比较扩展 gcd 与 `pow(a, -1, m)` 的结果；不互素时明确报错。
- 能说明费马小定理要求 $p$ 为素数且 $a$ 不被 $p$ 整除，并能用 $a^{p-1}\bmod p$ 做检查。

**难度跳跃**：官方分值约 15 到 25 分，整体平缓。真正变难的是从“会算”到“会构造”：扩展 gcd 需要保留系数，模逆元题开始要求证明和边界检查。

## 共同基础 D：RSA 11 题

**先修**：完成 Modular 前 5 题；会在字节串与整数之间转换；会用 `hashlib`；愿意记录参数、假设和验证过程。

官方 Public-Key 课程的 RSA 部分就是下面 11 项。RSA 类目还有更多题，本路线不展开。哈希（hash）把任意长度消息映射为固定长度摘要；签名通常对摘要做私钥运算，不直接签很长的原文。

### RSA 基础链 6 题

| 原名 | 目的 |
| --- | --- |
| [Modular Exponentiation](https://cryptohack.org/challenges/rsa_starter_1/) | 用 `pow(base, exponent, modulus)` 做快速模幂。 |
| [Public Keys](https://cryptohack.org/challenges/rsa_starter_2/) | 理解 $n=pq$ 与 $c=m^e\bmod n$ 的公钥表示。 |
| [Euler's Totient](https://cryptohack.org/challenges/rsa_starter_3/) | 计算 $\varphi(n)=(p-1)(q-1)$。 |
| [Private Keys](https://cryptohack.org/challenges/rsa_starter_4/) | 用 $d\equiv e^{-1}\pmod{\varphi(n)}$ 生成私钥。 |
| [RSA Decryption](https://cryptohack.org/challenges/rsa_starter_5/) | 用 $m=c^d\bmod n$ 解出明文。 |
| [RSA Signatures](https://cryptohack.org/challenges/rsa_starter_6/) | 先哈希消息，再用私钥指数签名，用公钥验证。 |

### RSA 结构题 5 题

| 原名 | 目的 |
| --- | --- |
| [Factoring](https://cryptohack.org/challenges/rsa_factoring/) | 从模数分解进入 RSA 攻击，比较位数与分解方法。 |
| [Monoprime](https://cryptohack.org/challenges/monoprime/) | 检查模数是否真的由两个不同素数组成。 |
| [Manyprime](https://cryptohack.org/challenges/manyprime/) | 面对多个因子的模数，选择适合多因子结构的分解思路。 |
| [Salty](https://cryptohack.org/challenges/salty/) | 检查异常小的公开指数会怎样破坏 RSA。 |
| [Modulus Inutilis](https://cryptohack.org/challenges/modulus_inutilis/) | 检查消息长度、指数和模运算是否真的发生了回绕。 |

**目的**：先完整走一遍“生成参数 → 加密 → 解密 → 签名 → 验证”，再学会在参数异常时选择攻击面。RSA 的难点通常不在公式，而在判断哪条前提被破坏。

### 本地小实验：RSA 往返

下面只用标准库，数字是本地教学样本，不对应任何平台题目。它验证算术闭环，不覆盖填充、密钥生成和真实安全性。

```python
p, q, e = 101, 113, 65537
n = p * q
phi = (p - 1) * (q - 1)
d = pow(e, -1, phi)

m = int.from_bytes(b"A", "big")
assert m < n
c = pow(m, e, n)

assert (e * d) % phi == 1
assert pow(c, d, n) == m
print("round-trip", m, c, pow(c, d, n))
```

输出：

```text
round-trip 65 11026 65
```

**验收**：

- 自造 $p,q,e,m$，完成密钥生成、加密、解密、签名与验签；断言 $ed\equiv1\pmod{\varphi(n)}$、$m<n$，并确认解密回到原值。
- 对 5 个结构题填写参数表：模数位数、公开指数、因子结构、消息与模数的关系、采用的方法、独立验证。
- 能说明教科书式 RSA（不带填充，直接对消息做幂运算）为什么是确定性的，以及实际协议为什么需要标准填充与编码；能区分加密密钥和签名密钥。

**难度跳跃**：官方分值约 10 到 50 分。前 6 题是线性计算链；后 5 题从套公式变成“先识别错误前提”。Factoring 的难点是工具选择，Monoprime 和 Manyprime 的难点是因子结构，Salty 与 Modulus Inutilis 的难点是低指数和消息长度。分值高低不等于耗时，不要用试除硬扛大模数。

## 专项 E：Modular 后 6 题

**先修**：完成 Modular 前 5 题；能读简单代数推导；愿意用小模数手算验证。AES 和 RSA 都不要求先完成本组。

**题单**：

| 原名 | 目的 |
| --- | --- |
| [Quadratic Residues](https://cryptohack.org/challenges/root0/) | 判断平方剩余，并在小模数下求平方根。 |
| [Legendre Symbol](https://cryptohack.org/challenges/root1/) | 用欧拉判别法快速判断二次剩余。 |
| [Modular Square Root](https://cryptohack.org/challenges/tonelli-shanks/) | 理解 Tonelli-Shanks，以及 $p\equiv3\pmod4$ 的简化情形。 |
| [Chinese Remainder Theorem](https://cryptohack.org/challenges/crt1/) | 合并两两互素的同余式，并验证唯一解。 |
| [Adrien's Signs](https://cryptohack.org/challenges/adrien/) | 把二次剩余性质用于按位构造的密文分析。 |
| [Modular Binomials](https://cryptohack.org/challenges/bionomials/) | 练习二项式展开、模运算与 gcd 的组合推理。 |

**目的**：这是数论与 RSA 之间的加练层，重点在“构造”和“选择判据”，不在背算法名称。后两题是综合题，允许卡住，但要把假设写清楚。

**验收**：

- 能计算 Legendre 符号，并对 $p\equiv3\pmod4$ 与 $p\equiv1\pmod4$ 各说明一种开方路径。
- 能用 CRT 合并三组同余式，代回每组检查；能解释为什么要求模数两两互素。
- 加练不强制全通：至少完成 Quadratic Residues、Legendre Symbol、Modular Square Root、Chinese Remainder Theorem，再尝试至少一道 80 分综合题，并为未完成题写出卡点。

**难度跳跃**：官方分值约 25 到 80 分。前四题从判定走向构造；Adrien's Signs 和 Modular Binomials 需要把“性质”变成推理链。80 分题可能比某些 RSA 题更耗时，不要按分值线性估算。

## 专项 F：AES 14 题

**先修**：完成 Intro 10 题；熟悉 XOR、字节切片和 4×4 矩阵索引；模式部分还要会发 HTTP 请求、解析 JSON 和十六进制。建议先完成 Modular 前 5 题，便于理解有限域运算。

官方 Symmetric Cryptography 课程共 14 题。下面按“AES 原理 7 题”和“模式与密钥使用错误 7 题”拆分，不改变官方题目顺序。ECB（电子密码本）逐块独立加密；CBC（密码块链接）用前一密文块与 IV（初始化向量）链接；OFB（输出反馈）与 CTR（计数器模式）把块密码转成密钥流。混淆（confusion）指密钥与密文的关系足够复杂，扩散（diffusion）指单字节变化会影响整个状态。

### AES 原理 7 题

| 原名 | 目的 |
| --- | --- |
| [Keyed Permutations](https://cryptohack.org/challenges/aes0/) | 理解块密码是带密钥的一一映射。 |
| [Resisting Bruteforce](https://cryptohack.org/challenges/aes1/) | 比较 $2^{128}$ 密钥空间、已知最佳攻击和暴力破解。 |
| [Structure of AES](https://cryptohack.org/challenges/aes2/) | 认识状态矩阵与 AES-128 的 10 轮结构。 |
| [Round Keys](https://cryptohack.org/challenges/aes3/) | 将轮密钥与状态逐字节 XOR，理解 AddRoundKey。 |
| [Confusion through Substitution](https://cryptohack.org/challenges/aes4/) | 用 S-box（替换盒）和逆 S-box 建立非线性替换。 |
| [Diffusion through Permutation](https://cryptohack.org/challenges/aes5/) | 用 ShiftRows 和 MixColumns 理解扩散与雪崩。 |
| [Bringing It All Together](https://cryptohack.org/challenges/aes6/) | 按逆序组合逆变换，完成 AES-128 解密。 |

**目的**：不调用 AES 库，从零件搭出可解释的 AES-128。每道题只增加一个变换，最后再处理逆轮序和轮密钥顺序。

**验收**：

- 每个逆变换都能单独测试，例如对自造状态做“变换 → 逆变换”回到原值。
- 完成教学样本中 16 字节块的解密，用各个变换的往返测试验证结果；能说明 S-box 主要提供混淆（confusion），ShiftRows 与 MixColumns 共同提供扩散（diffusion）。
- 能解释 AES-128 的 10 轮、11 个轮密钥，以及最后一轮为何不执行 MixColumns。

**难度跳跃**：官方分值约 5 到 50 分。前六题是逐件拼装；第 7 题把逆 S-box、逆 ShiftRows、逆 MixColumns 和轮密钥逆序组合起来，是第一个综合台阶。矩阵按行还是按列排列必须固定，否则结果会错得很隐蔽。

### 模式与密钥使用错误 7 题

| 原名 | 目的 |
| --- | --- |
| [Modes of Operation Starter](https://cryptohack.org/challenges/block_cipher_starter/) | 通过加解密接口认识分组模式的基本行为。 |
| [Passwords as Keys](https://cryptohack.org/challenges/passwords_as_keys/) | 理解口令熵不足与快速派生造成的枚举风险。 |
| [ECB Oracle](https://cryptohack.org/challenges/ecb_oracle/) | 观察 ECB 的确定性，并利用可控明文与分块对齐。 |
| [ECB CBC WTF](https://cryptohack.org/challenges/ecbcbcwtf/) | 分析 CBC 加密与 ECB 解密混用时的块关系。 |
| [Flipping Cookie](https://cryptohack.org/challenges/flipping_cookie/) | 理解 CBC 的可延展性与缺少完整性保护的风险。 |
| [Symmetry](https://cryptohack.org/challenges/symmetry/) | 观察 OFB 如何生成密钥流，以及加密与解密的对称性质。 |
| [Bean Counter](https://cryptohack.org/challenges/bean_counter/) | 检查自建 CTR 的计数器和 nonce 管理，寻找密钥流复用。 |

**目的**：把“算法没错，但用法错了”具体化。每题先写前置条件，再判断问题属于密钥、IV 或 nonce、分组模式，还是完整性保护。

**验收**：

- 选择 AES 专项后，先完成原理 7 题，再推进模式题；至少独立完成 5 道模式题，其余写出卡点和下一步实验。
- 每题一页记录：前置条件、观察到的结构、攻击面、验证方式、修复建议。
- 能在本地复现重复块、位翻转或密钥流复用，而不是只在远程接口上试；公开笔记不写真实 flag。

**难度跳跃**：官方分值约 15 到 60 分。模式题从单块计算转到 API、可变长度输入和字节对齐；ECB Oracle 与 Flipping Cookie 需要主动构造输入，Symmetry 和 Bean Counter 需要理解“密钥流被复用”这一层，不再只是调用解密函数。

## 专项 G：DH 7 题

**先修**：完成 Modular 前 5 题；理解群、生成元、子群阶和离散对数；会用 `pow` 和字节转换；最后两题还要会 socket 与 JSON。AES 基础有助于使用最后一题的解密脚本。

这里的群（group）是带一种满足结合律、有单位元和逆元的运算的集合；生成元（generator）是反复运算可得到整个群的元素；子群阶是子群中元素的个数；离散对数（DLP）是已知 $g$ 与 $g^a$，求 $a$ 的问题。

### DH Starter 5 题

| 原名 | 目的 |
| --- | --- |
| [Working with Fields](https://cryptohack.org/challenges/dh-starter-1/) | 在素域中求逆元，确认域运算的封闭性。 |
| [Generators of Groups](https://cryptohack.org/challenges/dh-starter-2/) | 找生成元，理解元素的阶与子群。 |
| [Computing Public Values](https://cryptohack.org/challenges/dh-starter-3/) | 计算 $g^a\bmod p$，认识安全素数与参数选择。 |
| [Computing Shared Secrets](https://cryptohack.org/challenges/dh-starter-4/) | 用 $A^b\equiv B^a\pmod p$ 计算共享秘密。 |
| [Deriving Symmetric Keys](https://cryptohack.org/challenges/dh-starter-5/) | 把共享秘密经哈希派生为 AES 密钥，并解密消息。 |

### DH 中间人 2 题

| 原名 | 目的 |
| --- | --- |
| [Parameter Injection](https://cryptohack.org/challenges/parameter_injection/) | 检查中间人能否替换 DH 参数或公钥，使共享秘密退化。 |
| [Export-grade](https://cryptohack.org/challenges/export_grade/) | 分析参数协商降级到弱群后，离散对数与密钥恢复的成本。 |

**目的**：先自己实现一轮 DH，再把视角移到协议层：双方算出的秘密相同，不代表他们知道对方是谁，也不代表参数是安全的。

**验收**：

- 本地写双人 DH：公开 $g,p,A,B$，双方各自算出同一个共享秘密；共享秘密再经 SHA-256 派生密钥，能解密本地 AES-CBC 样本。
- 能验证公钥范围，拒绝 $0$、$1$ 和明显不属于目标子群的值，并解释为什么“参数由对端提供”是风险。
- 对两题中间人攻击各写一页：攻击者替换了什么、服务端缺少哪项验证、如何修复；只在官方题面给出的主机和端口交互。

**难度跳跃**：官方分值约 10 到 100 分。Starter 5 题是连续计算链，参数都给出；Parameter Injection 和 Export-grade 转到协议信任与协商，Export-grade 的难点主要在参数强度和降级路径，不是 `pow` 本身。

## 自测

先写自己的答案，再展开提示。下面的问题只检查概念，不对应任何平台题目的 flag。

### 自测 1：重复密钥覆盖范围

已知明文前缀覆盖密文前 7 个字节，重复密钥长 5 字节。能恢复哪些密钥位置？如果前缀只有 3 字节呢？

??? tip "提示"

    密钥下标按 $i\bmod5$ 循环。7 个字节覆盖完整的 5 个位置，并重复前 2 个位置；3 个字节只能覆盖前 3 个位置，剩余密钥字节无法仅凭这段已知明文确定。

### 自测 2：RSA 的欧拉函数

若 $n=p^2$，$\varphi(n)$ 是多少？若 $n$ 本身是素数呢？

??? tip "提示"

    $\varphi(p^2)=p^2-p=p(p-1)$，因为 $1$ 到 $p^2$ 中与 $p^2$ 不互素的是 $p$ 的倍数。若 $n$ 是素数，则 $\varphi(n)=n-1$。

### 自测 3：ECB 与 CBC

ECB 和 CBC 在相同明文块上有什么可观察差异？CBC 的 IV 解决了什么，又没有解决什么？

??? tip "提示"

    ECB 对相同明文块产生相同密文块，结构会泄漏；CBC 用 IV 与前一块链接，隐藏相同块的直接相等关系。IV 不提供完整性，攻击者仍可能翻转或篡改密文，因此还需要消息认证码（MAC）或带关联数据的认证加密（AEAD）。

### 自测 4：DH 的共享秘密

写出 DH 双方共享秘密相同的理由，并说明为什么未认证的 DH 仍会被中间人攻击。

??? tip "提示"

    双方分别计算 $(g^b)^a$ 与 $(g^a)^b$，二者都等于 $g^{ab}\bmod p$。中间人可以分别与两边建立密钥，只要协议没有认证参与者身份，双方就无法发现各自面对的是攻击者。

### 自测 5：AES 的混淆与扩散

AES 的 S-box 和 ShiftRows 分别主要提供 confusion 还是 diffusion？

??? tip "提示"

    S-box 提供 confusion，使密钥与密文的关系非线性；ShiftRows 与 MixColumns 共同提供 diffusion，使一个字节的变化扩散到整个状态。

## 记录与边界

私有记录建议包含：日期、题名、独立程度、输入参数、假设、最小实验、验证结果和下一步。可以使用[学习进度](../guide/progress.md)记录阶段，并按[解题方法](../guide/methodology.md)保存证据链。分享学习材料前核对平台规则，不公开账号、认证信息或仍在比赛中的答案。

截至 2026-12-07，本页核对了 CryptoHack 官方课程页、类目页、题名与题面路径；课程和题面仍可能调整，登录后的官方页面才是最终依据。课程目录可公开浏览；未登录访问具体题面路径时可能先重定向到挑战总览，登录后再打开，因此本页不保证每个题面链接在未登录状态直接显示内容。CryptoHack 可免费注册，提交 flag 需要登录。交互题只按题面给出的主机与端口操作，遵守平台规则，不扫描或爆破无关服务。题目完成情况由自己的验证与重做记录判断。

## Reference

- [CryptoHack · Introduction to CryptoHack](https://cryptohack.org/courses/intro/)：官方入门课程与 10 题目录。
- [CryptoHack · Modular Arithmetic](https://cryptohack.org/courses/modular/)：官方模运算课程与前后两组题单。
- [CryptoHack · Symmetric Cryptography](https://cryptohack.org/courses/symmetric/)：官方对称密码课程与 14 题目录。
- [CryptoHack · Public-Key Cryptography](https://cryptohack.org/courses/public-key/)：官方公钥课程，含 RSA、DH 与中间人部分。
- [NIST FIPS 197 · Advanced Encryption Standard](https://doi.org/10.6028/NIST.FIPS.197-upd1)：AES-128 的状态、轮函数与密钥扩展规范。
- [NIST SP 800-38A · Block Cipher Modes](https://doi.org/10.6028/NIST.SP.800-38A)：ECB、CBC、OFB 与 CTR 等模式的官方定义。
- [RFC 8017 · PKCS #1](https://www.rfc-editor.org/rfc/rfc8017)：RSA 加密、签名与标准填充方案。
- [RFC 7919 · Negotiated Finite Field Diffie-Hellman](https://www.rfc-editor.org/rfc/rfc7919)：有限域 DH 参数与协商的安全要求。
