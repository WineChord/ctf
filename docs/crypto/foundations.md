# 从字节到密码关系：编码、XOR、模逆元与 RSA

密码学题目的第一道坎常常不是公式，而是对象层次：屏幕上是 Base64 文本，程序里是字节，进入 RSA 后又是整数。如果不在每一步标明「当前对象是什么、长度是多少、有没有秘密」，公式再熟也容易算错。

本页把表示层、异或（XOR）、模逆元和玩具 RSA 串成一条可手算、可用 Python 断言的路线，再区分哈希、消息认证码（MAC）、签名与认证加密（AEAD）的安全目标。先修是会运行 Python 3，知道变量、函数、字节串和整数；不要求数论基础。建议先读[字节、编码与端序](../fundamentals/bytes-encoding.md)，之后按[密码学连续题单](practice.md)练习。

!!! warning "范围与安全边界"

    文中的 RSA 参数是为了讲清算术而选的教学样本，不对应任何在线题目，也不能用于保护真实数据。真实部署必须使用足够大的密钥、标准编码方案和成熟密码库。

## 1. 先问「秘密在哪里」

这五个概念都可能出现在题面里，但它们并不等价：

| 概念 | 使用什么秘密 | 能否恢复消息 | 主要目标 | 例子 |
| --- | --- | --- | --- | --- |
| 编码 | 无 | 可以 | 改变表示，便于传输或存储 | UTF-8、Hex、Base64 |
| 加密 | 对称密钥，或公钥加密与私钥解密 | 有正确解密密钥可以 | 保密性 | AES-GCM、RSA-OAEP |
| 哈希 | 无 | 设计上不可行 | 固定长度摘要 | SHA-256 |
| MAC | 共享密钥 | 设计上不可行 | 完整性与共享密钥认证 | HMAC-SHA256 |
| 数字签名 | 私钥签名，公钥验证 | 设计上不可行 | 完整性与签名者认证 | RSA-PSS、Ed25519 |

编码只改变表示，不提供保密性。Base64 能还原原文，但任何看到它的人都能解码。哈希也不使用秘密，任何人拿到消息都能重算摘要；只有当摘要来自可信渠道时，比较摘要才有完整性意义。低熵消息仍可能被枚举后比对摘要，单向性不等于口令安全。

MAC 与签名都能认证消息，但验证者范围不同。MAC 的验证者持有同一个共享密钥，因此他也能生成合法标签，无法向第三方证明「这是对方生成的」。签名由私钥持有者生成，公钥可公开分发，验证者不需要私钥。这里的「可向第三方证明」仍以公钥真实、私钥未泄漏和实现正确为前提。

## 2. 整数与字节：长度和精度都是信息

Python 的 `bytes` 是字节序列，`int` 是整数。`int.from_bytes()` 把字节解释成整数，`int.to_bytes()` 反向转换。问题在于：整数本身不保存「原来有几个前导零字节」。

```python
raw = bytes.fromhex("0041")
value = int.from_bytes(raw, byteorder="big")

assert value == 65
assert value.to_bytes(2, byteorder="big") == raw
assert value.to_bytes(1, byteorder="big") == b"A"

large = 2**53 + 1
assert int(float(large)) == 2**53
assert int(float(large)) != large
```

`b"\x00A"` 是两个字节，换成整数是 $65$；再调用 `to_bytes(1, "big")` 只能得到 `b"A"`，开头那个零字节已经丢失。这不是 Python 的缺陷，而是整数没有长度信息。协议或 RSA 标准会显式指定字节长度，RFC 8017 中的 I2OSP 就是「整数转固定长度字节串」的步骤；长度选错，后续解析就可能整体错位。

浮点数则是精度问题。Python 的 `int` 可以任意精度增长，但常用的 `float` 只能精确表示所有绝对值不超过 $2^{53}$ 的整数。$2^{53}+1$ 转成 `float` 会舍入成 $2^{53}$，再转回整数就已经不是原值。因此密码学代码不要用 `/` 做整数除法，也不要用 `math.pow()` 处理大整数；模幂用 `pow(base, exponent, modulus)`，整除用 `//`，整数平方根用 `math.isqrt()`。

## 3. XOR：性质简单，误用代价高

XOR（异或）对两个位相同则输出 0，不同则输出 1。对字节串，XOR 按位置逐字节进行，两边长度必须一致。它满足一组非常适合推导的性质：

$$
x\oplus 0=x,\qquad x\oplus x=0,\qquad x\oplus y=y\oplus x,\qquad (x\oplus y)\oplus z=x\oplus(y\oplus z)
$$

由此可得 $x\oplus y\oplus y=x$。若 $c=m\oplus k$，那么 $m=c\oplus k$，且 $k=c\oplus m$。只要知道三者中的任意两个，就能恢复第三个。XOR 也是自身的逆运算，同一段密钥流用两次就会互相抵消。

```python
def xor_bytes(left: bytes, right: bytes) -> bytes:
    if len(left) != len(right):
        raise ValueError("lengths must match")
    return bytes(a ^ b for a, b in zip(left, right))

message = b"local demo"
key = b"\xa5" * len(message)
cipher = xor_bytes(message, key)

assert xor_bytes(cipher, key) == message
assert xor_bytes(cipher, message) == key
```

这段代码只验证代数性质，不是安全加密。重复使用同一密钥流时，两份密文的 XOR 等于两份明文的 XOR：

$$
c_1\oplus c_2=(m_1\oplus k)\oplus(m_2\oplus k)=m_1\oplus m_2
$$

密钥在这一步完全消失。若攻击者知道一段明文，就能恢复对应位置的密钥流，解出另一份密文的相同位置。未覆盖的位置仍需要更多已知信息或结构。CTR 和基于密钥流的常见认证加密模式都要避免这种复用。

## 4. 模逆元：先检查最大公约数

对正整数模数 $m>1$，在模 $m$ 的意义下，$a$ 的模逆元是满足下式的整数 $x$：

$$
a x\equiv1\pmod m
$$

记作 $a^{-1}\bmod m$。它存在当且仅当 $\gcd(a,m)=1$，即二者没有大于 $1$ 的公因数。例如 $7\cdot15=105=4\cdot26+1$，所以 $7^{-1}\equiv15\pmod{26}$。而 $6$ 与 $26$ 的最大公约数是 $2$，不存在整数 $x$ 使 $6x\equiv1\pmod{26}$。

扩展欧几里得算法会求出满足 $a x+m y=\gcd(a,m)$ 的系数。若最大公约数为 1，系数 $x$ 就是一个逆元；若 $x$ 为负，加上若干个 $m$ 取非负余数即可。Python 3.8 及以上可以直接写 `pow(7, -1, 26)`，得到 `15`；不互素时它会抛出 `ValueError`。先检查存在性，再谈求值。

## 5. 玩具 RSA：从 65 到 2790 再回到 65

RSA（一种公钥密码体制）的公开参数是 $(n,e)$，私钥包含 $d$。教科书式的核心关系是：

$$
c=m^e\bmod n,\qquad m=c^d\bmod n
$$

其中 $0\le m<n$。下面使用两个不同素数，欧拉函数的乘积公式在此前提下成立。取 $p=61$、$q=53$、$e=17$、$m=65$，所有参数都是小整数，便于逐项验算。

### 5.1 计算模数与欧拉函数

$$
n=pq=61\times53=3233
$$

$$
\varphi(n)=(p-1)(q-1)=60\times52=3120
$$

$\varphi(n)$ 是不超过 $n$ 且与 $n$ 互素的正整数个数，称为欧拉函数。

$m=65$ 恰好也是 ASCII 字符 `A` 的码点，但这里先把它当作整数。真实协议必须先明确字节串到整数的转换方式与长度，不能靠「看起来像 A」猜回原文。

### 5.2 用扩展欧几里得求私钥指数

公开指数必须与 $\varphi(n)$ 互素。对 $17$ 和 $3120$ 做欧几里得除法：

$$
\begin{aligned}
3120&=183\cdot17+9\\
17&=1\cdot9+8\\
9&=1\cdot8+1\\
8&=8\cdot1+0
\end{aligned}
$$

最大公约数是 $1$，所以逆元存在。从最后的余数反推：

$$
1=9-8=2\cdot9-17=2\cdot3120-367\cdot17
$$

因此 $-367$ 是 $17$ 模 $3120$ 的一个逆元，取非负代表元：

$$
d=3120-367=2753
$$

代回检查：

$$
17\cdot2753=46801=15\cdot3120+1
$$

即 $17d\equiv1\pmod{3120}$。这里的 $d=2753$ 就是教学样本的私钥指数。

### 5.3 逐次平方计算密文

把指数写成二进制：

$$
17=16+1=(10001)_2
$$

从 $65^1$ 开始不断平方并对 $3233$ 取模：

| 幂 | 计算 | 模 $3233$ |
| --- | --- | --- |
| $65^1$ | 直接取值 | $65$ |
| $65^2$ | $65^2=4225$ | $992$ |
| $65^4$ | $992^2=984064$ | $1232$ |
| $65^8$ | $1232^2=1517824$ | $1547$ |
| $65^{16}$ | $1547^2=2393209$ | $789$ |

最后把对应二进制位为 1 的幂相乘：

$$
65^{17}=65^{16}\cdot65^1\equiv789\cdot65=51285\equiv2790\pmod{3233}
$$

因为 $51285=3233\times15+2790$，所以 $c=2790$。

### 5.4 用中国剩余定理解密

直接用 $2790^{2753}\bmod3233$ 也可以，但指数很大。分解 $n$ 后，可以分别在模 $61$ 和模 $53$ 下计算，再用中国剩余定理（CRT）合并。CRT 把多个两两互素的同余式合并成一个模乘积下的同余式。

$$
2790\bmod61=45,\qquad 2790\bmod53=34
$$

本样本中 $65$ 与 $61$、$53$ 都互素。由费马小定理（若 $p$ 为素数且 $p\nmid m$，则 $m^{p-1}\equiv1\pmod p$），指数可以按 $p-1$ 和 $q-1$ 约简：

$$
d\bmod60=53,\qquad d\bmod52=49
$$

用平方-乘计算：

$$
45^{53}\equiv4\pmod{61},\qquad 34^{49}\equiv12\pmod{53}
$$

设 $m=4+61k$。代入模 $53$ 的同余式：

$$
4+8k\equiv12\pmod{53}
$$

即 $8k\equiv8\pmod{53}$。因为 $8$ 与 $53$ 互素，两边乘以 $8^{-1}\equiv20$，得到 $k\equiv1\pmod{53}$。取 $k=1$，于是 $m=4+61=65$。它同时满足 $65\bmod61=4$ 和 $65\bmod53=12$，在模 $3233$ 下唯一。

### 5.5 用 Python 断言整条链

下面代码需要 Python 3.8 及以上，因为使用了负指数模幂 `pow(e, -1, phi)`。

```python
def modexp(base: int, exponent: int, modulus: int) -> int:
    if exponent < 0 or modulus <= 1:
        raise ValueError("this teaching function requires exponent >= 0 and modulus > 1")
    result = 1
    base %= modulus
    for bit in bin(exponent)[2:]:
        result = result * result % modulus
        if bit == "1":
            result = result * base % modulus
    return result


p, q, e, m = 61, 53, 17, 65
n = p * q
phi = (p - 1) * (q - 1)

assert n == 3233
assert phi == 3120
assert pow(e, -1, phi) == 2753
d = pow(e, -1, phi)
assert 17 * d % phi == 1

c = modexp(m, e, n)
assert c == 2790
assert modexp(c, d, n) == m
assert pow(c, d, p) == m % p == 4
assert pow(c, d, q) == m % q == 12

print(n, phi, d, c, modexp(c, d, n))
```

输出：

```text
3233 3120 2753 2790 65
```

### 5.6 为什么这只能当教学样本

这组参数的模数只有 12 个二进制位，试除就能分解；没有随机填充，加密结果是确定性的；消息很短，攻击者甚至可以枚举候选明文；裸 RSA 还具有可延展性，修改密文可能让明文产生可预测变化。签名若直接对裸消息做私钥指数运算，会留下存在性伪造（攻击者能构造出某些通过验证的消息与签名组合）等问题。

真实标准不是「把公式换大一点」这么简单。RFC 8017 规定了 I2OSP、RSAES-OAEP 加密和 RSASSA-PSS 签名等完整流程，实际代码应调用经过审查的密码库，而不是自己拼填充或随机数。

## 6. 哈希、MAC 与签名分别证明什么

哈希把任意长度消息映射成固定长度摘要。SHA-256 输出 32 字节；输入空间远大于输出空间，所以碰撞必然存在，安全性要求是找不到碰撞（两条不同消息同一摘要）、原像（由摘要恢复消息）或第二原像（为给定消息找另一条同摘要消息）。哈希本身不带密钥，攻击者可以同时替换消息和摘要，因此它不能单独证明消息来自谁。

MAC 用共享密钥把消息压成认证标签。以 HMAC（Hash-based MAC）为例：

```python
import hashlib
import hmac


def verify(key: bytes, message: bytes, received: str) -> bool:
    expected = hmac.new(key, message, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, received)


key = b"local-demo-key"
message = b"amount=65"
tag = hmac.new(key, message, hashlib.sha256).hexdigest()

assert verify(key, message, tag)
assert not verify(key, b"amount=650", tag)
```

验证标签应使用 `hmac.compare_digest()`，不要用普通的 `==` 比较，以减少按内容提前返回造成的时序差异。MAC 能证明「持有同一密钥的一方生成了这个标签」，不能让第三方独立判断是谁生成的。

签名用私钥生成、公钥验证。在摘要整数满足 $0\le H(m)<n$ 的教学关系中，可以写成：

$$
\sigma=H(m)^d\bmod n,\qquad \sigma^e\bmod n=H(m)
$$

但这只是指数关系，不是可直接部署的方案。真实 RSA 签名要按 RFC 8017 使用标准签名方案（如 RSASSA-PSS）并校验参数；不要把「私钥加密、公钥解密」当成标准签名实现。签名让持有真实公钥的第三方也能验证，但公钥分发、私钥保护和吊销机制仍决定它实际证明了什么。

## 7. AEAD 与 nonce：CBC 要不可预测，CTR 要唯一

AEAD（Authenticated Encryption with Associated Data，带关联数据的认证加密）同时提供保密性和完整性。关联数据（AAD）不加密，但会被认证，例如协议头或路由信息。nonce（一次性数值）用于区分同一密钥下的不同加密调用。解密时先验证认证标签，失败就不要输出明文，也不要返回可区分的错误细节。

随机量的要求随模式而变：

| 构造 | 随机量 | 核心要求 | 违反后的主要后果 |
| --- | --- | --- | --- |
| CBC（密码块链接，不认证） | IV（初始化向量） | 加密时必须不可预测 | 选择明文攻击更容易，且没有完整性 |
| CTR（计数器模式，不认证） | nonce 与计数器 | 同一密钥下唯一，计数器不重叠 | 密钥流复用，明文 XOR 泄漏 |
| AES-GCM 等要求唯一 nonce 的 AEAD | nonce | 同一密钥下唯一 | 保密性与认证同时受损，可能被伪造 |

CBC（Cipher Block Chaining）把前一个密文块与当前明文块 XOR 后再加密，第一个块使用 IV。IV 不需要保密，但必须不可预测；如果攻击者能预测或选择 IV，就能影响首个块的输入，增加制造相同块输入和选择明文攻击的机会。CBC 本身不提供完整性：翻转某个密文块的位，会以可预测方式影响后一个明文块，却不会被自动发现，因此不能代替 MAC 或 AEAD。

CTR（Counter mode）把块密码变成密钥流：

$$
C_i=P_i\oplus E_K(\mathrm{nonce}\|i)
$$

同一密钥下，nonce 与计数器组合出的块绝不能重复，否则两段消息使用同一密钥流。此时：

$$
C_1\oplus C_2=P_1\oplus P_2
$$

CTR 的 nonce 不要求不可预测，但必须保证唯一，并且计数器不能回绕。随机 nonce 也会有碰撞概率，高用量系统应按标准选择 nonce 构造、限制单密钥用量或及时轮换密钥。

不同 AEAD 构造的 nonce 规则要按各自规范判断。这里以要求唯一 nonce 的 GCM 为例，nonce 不必保密，但不能在同一密钥下重复；重复 nonce 会暴露明文之间的 XOR 关系，并危及认证，严重时可能恢复认证密钥、伪造标签。不要把 nonce 当成「随机数随便填」：生成、持久化和重启后的状态都要纳入设计。

## 8. 六道自测

先写自己的答案，再展开提示。

### 自测 1：五种对象

Base64 文本、AES-GCM 密文、SHA-256 摘要、HMAC 标签、RSA-PSS 签名分别主要提供什么？哪些需要秘密？

??? tip "提示"

    Base64 只是编码，无秘密、可逆；AES-GCM 提供保密性和完整性，需要密钥；SHA-256 是无密钥摘要；HMAC 需要共享密钥；RSA-PSS 用私钥签名、公钥验证。后两者都能认证，但 MAC 的验证者也能生成标签。

### 自测 2：XOR 与密钥流

已知 $c=m\oplus k$。若知道明文前 4 字节是 `b"FLAG"`，能恢复什么？若同一密钥流又加密了 $m'$，攻击者还需要 $k$ 吗？

??? tip "提示"

    前 4 字节密钥流为 $k=c\oplus\texttt{b"FLAG"}$。两份密文满足 $c\oplus c'=m\oplus m'$，不需要知道 $k$ 就能得到两份明文的 XOR；再结合已知明文或语言结构，可继续推断部分内容；覆盖多少位置取决于已有信息。这正是密钥流不能复用的原因。

### 自测 3：模逆元

$7$ 在模 $26$ 下的逆元是多少？$6$ 在模 $26$ 下有逆元吗？

??? tip "提示"

    $7\cdot15=105=4\cdot26+1$，所以逆元是 $15$。$\gcd(6,26)=2\ne1$，因此不存在逆元；`pow(6, -1, 26)` 会抛出 `ValueError`。

### 自测 4：RSA 小变体

令 $p=5$、$q=11$、$e=3$、$m=7$。求 $n$、$\varphi(n)$、$d$、$c$，并验证解密回到 $7$。

??? tip "提示"

    $n=55$，$\varphi(n)=4\cdot10=40$，$d=27$，因为 $3\cdot27=81\equiv1\pmod{40}$。密文 $c=7^3\bmod55=343\bmod55=13$，解密 $13^{27}\bmod55=7$。

### 自测 5：IV 与 nonce

CBC 的 IV 与 CTR 的 nonce 各要求什么？如果 AES-GCM 的 nonce 在同一密钥下重复，会破坏什么？

??? tip "提示"

    CBC 的 IV 必须在加密时不可预测，但不必保密；CTR 的 nonce 与计数器在同一密钥下必须唯一，计数器不能重叠。AES-GCM 的 nonce 重复会危及保密性和认证，可能泄漏明文 XOR 关系并被伪造。

### 自测 6：字节与浮点

`int.from_bytes(b"\x00A", "big")` 得到什么？再调用 `to_bytes(1, "big")` 会丢失什么？为什么不能先把 $2^{53}+1$ 转成浮点数再处理？

??? tip "提示"

    `int.from_bytes` 得到 $65$；再转成一个字节会得到 `b"A"`，丢失前导零字节。$2^{53}+1$ 超出浮点数能精确表示所有整数的范围，会舍入成 $2^{53}$；密码学计算应保持 `int`，模幂用 `pow(a, e, m)`。

## 9. 一张检查表

- 每一层都标明是文本、字节还是整数，并记录长度、端序和转换函数。
- 求模逆元前先算 $\gcd(a,m)$，确认结果为 1。
- RSA 小样本至少断言 $n$、$\varphi(n)$、$d$、$c$ 和往返结果；确认 $0\le m<n$。
- 哈希、MAC、签名不能互相替代；认证标签用 `compare_digest()` 比较。
- CBC 的 IV 要不可预测，CTR 与 AES-GCM 的 nonce 要唯一；认证失败不输出明文。

## Reference

- [CryptoHack · Introduction to CryptoHack](https://cryptohack.org/courses/intro/)：编码、XOR 与字节到整数的入门课程。
- [CryptoHack · Modular Arithmetic](https://cryptohack.org/courses/modular/)：gcd、扩展欧几里得与模逆元。
- [CryptoHack · Public-Key Cryptography](https://cryptohack.org/courses/public-key/)：RSA 与公钥密码课程。
- [Python 3 · Built-in Types](https://docs.python.org/3/library/stdtypes.html)：`int.from_bytes`、`int.to_bytes`、浮点精度与位运算。
- [Python 3 · hmac](https://docs.python.org/3/library/hmac.html)：HMAC 接口与 `compare_digest`。
- [RFC 8017 · PKCS #1](https://www.rfc-editor.org/rfc/rfc8017)：RSA 的 I2OSP、RSAES-OAEP 与 RSASSA-PSS。
- [RFC 5116 · AEAD](https://www.rfc-editor.org/rfc/rfc5116)：AEAD 接口与 nonce 唯一性要求。
- [NIST SP 800-38A](https://csrc.nist.gov/pubs/sp/800/38/a/final)：CBC、CTR 等分组密码模式。
