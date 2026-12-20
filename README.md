# Sony WH-1000XM5 固件降级

2026-12-20 实测成功：国行 WH-1000XM5（ServiceID `MDRID295402`）从固件 **2.4.1 降级到 1.1.3**，以获得更好的降噪体验，使用 Mac（运行代理）+ 一台闲置小米 Android 手机（无 Google Play，侧载修改版 App）。

> ⚠️ 非官方操作，有变砖和影响保修的风险，索尼官方明确表示固件升级后不能回退。操作前请自行评估，风险自负。降到 1.1.3 会失去 2.0.2 加入的 LDAC + 多设备连接同时使用、头部追踪等功能，也会带回后续版本修复的蓝牙通信安全问题。如需降级到其他版本的固件，需要提前了解该版本的功能和问题，以下操作流程可以复用。

## 工具来源（重要）

本仓库用到的代理工具、修改版 App 和固件文件**全部来自开源项目 [lzghzr/MDR_Proxy](https://github.com/lzghzr/MDR_Proxy)**，本仓库只是把本次实测用到的具体版本归档在一起并记录流程，所有功劳归原项目。原理：电脑上运行 MDR_Proxy 冒充索尼更新服务器，手机上的修改版 Sound Connect 通过代理拿到旧固件，再经蓝牙传给耳机。

## 仓库内容

| 路径 | 内容 |
| --- | --- |
| `apk/SoundConnect_13.0.8_unsafe.zip` | 修改版 Sound Connect 13.0.8（含配套证书/私钥），来自 MDR_Proxy 的 Releases |
| `firmware/1.1.3_UPG_enc_secureboot_SAMD.92db5b4cdd1e2e4cfc98bed6fff6fabaf5afaf3f.bin` | WH-1000XM5 1.1.3 固件（约 4.8 MB），来自 MDR_Proxy 固件库 `firmware/2954/MDRID295400/` |
| `toolkit/MDR_Proxy/` | MDR_Proxy 代理程序（上游 Releases 预编译版，去掉了 Windows 的 `node.exe`），已按本次实测的目录结构放好 13.0.8 配套证书与 1.1.3 固件 |

校验值：

- `SoundConnect_13.0.8_unsafe.zip` SHA-256：`21c0422feef1bd911ea6cafc4d3ec053c63bb2ee19f4b9d46c5aee41dae0a3f3`
- 1.1.3 固件 SHA-1：`92db5b4cdd1e2e4cfc98bed6fff6fabaf5afaf3f`（与文件名中的哈希一致）

## Android机上需要安装的Sound Connect App 版本

**修改版 App 必须用 13.0.8**

实测中先用 13.4.0：代理日志能看到 `/custom_fw.bin` 被请求，App 进度 2% 跳到 100%（这只是固件从电脑下载到手机），随后进度条消失、回到更新页面，耳机版本仍是 2.4.1——蓝牙传输阶段根本没有开始。整套换成 13.0.8（APK + 配套证书/私钥一起换）后一次成功。13.3.0 起官方 App 包体积从约 96 MB 跳到 120 MB，疑似更新流程在这一代有改动。

另外两个坑：

- 固件库里文件名带 `.sameasMDRID295400` 的是只有几十字节的占位/引用文件，**不能用**；真固件约 4.8 MB，下载后务必核对大小和哈希。
- 修改版 App、证书、私钥必须**整套配套**，不能混用不同版本的包；换版本时先卸载手机上的旧修改版再装新的。

## 流程（Mac + 小米）

### 准备

- 耳机和手机都充足电；降级全程耳机不要充电、不要关机。
- 断开耳机与其他设备（iPhone、Mac 等）的连接，最好暂时关掉那些设备的蓝牙，避免多设备连接抢连接。
- 手机和电脑连同一个路由器 Wi-Fi（不要用访客网络），两边关掉 VPN/代理类 App，手机移动数据也关掉。
- 电脑装好 Node.js。

### 1. 电脑上准备代理

```bash
cd toolkit/MDR_Proxy
node mdrproxy.js
```

（`toolkit/MDR_Proxy/` 是上游 Releases 里 `MDR_Proxy.zip` 的预编译版，已去掉其中 83 MB 的 Windows `node.exe`，Mac/Linux 需自备 Node.js；也可以按上游仓库说明克隆源码后 `npm install && npm run build && npm start`，效果相同。）

启动后选择模式 **3**（强刷自定义固件），再按编号选择 1.1.3 固件文件。看到“已启动代理服务，端口: 8848”即就绪。目录约定：

- `security/` 里放 `mdrproxy-cert.pem` 和 `mdrproxy-key.pem`（本仓库已放好 13.0.8 配套的那对）
- `custom/` 里放要刷的固件 `.bin`（本仓库已放好 1.1.3）

如果从上游重新获取：固件在 [firmware/2954/MDRID295400](https://github.com/lzghzr/MDR_Proxy/tree/master/firmware/2954/MDRID295400) 目录，修改版 App 在 [Releases](https://github.com/lzghzr/MDR_Proxy/releases) 里下载 `SoundConnect_13.0.8_unsafe.zip`。

### 2. 手机上装修改版 App 并设代理

1. 解压 `apk/SoundConnect_13.0.8_unsafe.zip`，把其中的 APK 传到小米安装（侧载，不需要 Google Play）。建议只用闲置手机装这个修改版 App，不要装在主力机上。
2. 小米 Wi-Fi 设置里把代理改为手动：主机名填电脑的局域网 IP，端口填 `8848`。

### 3. 开始降级

1. 耳机连接小米，打开修改版 App。先确认设置：多设备连接关、“自动关机”设为不自动关机、“软件自动下载”保持开启；手机息屏时间调到最长，App 电池策略设为无限制。
2. 进入更新页面。拦截成功时页面显示“版本 1”并出现代理自带的免责声明文字（版本号是代理写死的，不代表固件版本）。
3. 点开始。进度先快速到 100%（固件下载到手机），随后进入蓝牙传输阶段，整个过程约 20–40 分钟，中途不要关耳机、不要停代理、不要让手机息屏太久。
4. 完成后在 App 里确认固件版本显示 **1.1.3**。若 App 报告失败，先查版本号再判断——有案例是报告失败但实际已降级成功。

电脑终端不显示进度，只记录请求；出现 `已捕获到 /custom_fw.bin` 说明固件开始下载到手机。

### 4. 防止主力机把固件升回去

降级后 iPhone 第一次连接耳机前，先断网（关 Wi-Fi 并关掉 Sound Connect 的蜂窝数据，或飞行模式 + 单独开蓝牙），连上后在官方 App“设备设置 → 系统”里关掉**软件自动下载**，再恢复网络。之后弹更新提示一律选“稍后”。不要靠卸载重装官方 App 来防升级——重装会重置设置，自动下载默认开启。

### 5. 清理

- 删除手机 Wi-Fi 的手动代理，恢复移动数据。
- 电脑终端 Ctrl+C 停掉代理。
- 卸载手机上的修改版 App。
- 耳机设置（自动关机、多设备连接等）按习惯调回；如降噪/触控异常，可初始化耳机（关机状态长按电源 + NC/AMB 7 秒）后重新配对。

## 安全说明

`apk/` 里的 zip 和 `toolkit/MDR_Proxy/security/` 里的证书/私钥是上游 Releases 公开发布的那一套，修改版 App 会信任该代理证书，因此**只应在闲置手机上、降级期间短暂使用**，不要用它登录任何账号，降级后及时卸载并移除手机的代理设置。

## 致谢

- [lzghzr/MDR_Proxy](https://github.com/lzghzr/MDR_Proxy) —— 代理工具、修改版 App 构建与固件库
- Reddit r/SonyHeadphones 的 WH-1000XM5 降级帖 —— 最初的方法参考
