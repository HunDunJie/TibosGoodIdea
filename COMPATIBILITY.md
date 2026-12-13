# Compatibility / 兼容性

Version 0.8.0-rc.30 · Windows 11 x64 · Microsoft Store Codex

## Current evidence / 当前证据

- rc.30 on Codex 26.1209.2770.0 fixed the case where rc.29 detected the modules but skipped the window because feature navigation was off. A live controller attached to the running app. A cropped visual check confirmed the four controls and both quotas in a single 40 px row below the workspace, with the 260 px sidebar unchanged in width. The account matched the quota cache, the native composer was recognized and the task monitor reported ongoing work. No draft submission, reset, audio playback or shutdown was triggered.
- rc.30 已在实际窗口确认新版无独立图标导航条的布局。侧边栏保持原位，右下角能看到功能按钮、点数、两项额度、倒计时和可用重置。未执行真实发送或重置。

- [Codex 26.1209.2770.0](docs/compatibility-26.1209.2770.0.json) now ships its renderer in webview.asar alongside app.asar. A network-isolated browser loaded the installed Rspack modules and verified 11 feature exports, six usage/reset exports, the local conversation route and shared store identity. Fixtures exercise the nested composer input, acceptance callbacks, blocked states, navigation and draft preservation. These checks did not attach to the signed-in session or submit messages
- Codex 26.1209.2770.0 的界面资源已拆分。隔离浏览器加载了本机安装包中的真实模块，核对了额度、重置、草稿、导航、任务监测和完成提醒的接口。发送回调和拦截行为由模拟测试覆盖。未连接登录中的会话

- Codex 26.1117.4957.0: an isolated read-only adapter verified split thread identity and persisted draft bindings, native navigation, the status/view submit component, completion subscription, usage refresh, all six reset exports and task monitoring. Task readback correctly detected active local work. No real submission, reset, audible playback or shutdown was requested
- Reset scheduling considers both 5h and weekly windows and uses a three-minute grace period. Sending additionally requires fresh usable quota data; detached reminders retain the saved two-window recovery plan

- Codex 26.1106.6628.0: AST discovery and a read-only isolated adapter verified the status/view submission component against the installed renderer fingerprints. The old response-state component remains covered by fixtures. Unknown/ambiguous live contracts fail explicitly. Reset exports, ongoing-task detection and active usage polling were checked without sending real drafts or consuming resets
- Codex 26.1103.4239.0: a real native usage GET verified current-account cache updates and reminder-sample synchronization. Read-only checks verified externally mounted navigation methods and the composer scope; task monitoring correctly detected local work. Scheduled submission was tested only with isolated native-handler fixtures
- Codex 26.1103.4239.0: read-only live checks verified the Rspack native usage/reset loading group, all six API exports and the matching root store. Isolated tests cover three languages, local/remote/hotkey-window chats, reset completion and legacy bindings. The user's working window was not used for a real reset
- Codex 26.1027.6604.0: the installed client uses user/account-scoped quota queries. Read-only live cache checks confirmed the response format; regression tests cover quota display, reset inventory, refresh queries, native sending and account isolation with both current and legacy cache keys
- System volume appears in a separate notice near the reminder buttons and is checked after startup display and when either reminder is enabled; notices never change volume or take focus
- Update connections prefer a configured HTTP/HTTPS environment or Windows manual proxy, fall back to direct on transport failure, and use direct connections when no proxy is configured. Existing signature, host, size and rollback checks remain in place

- Codex 26.1027.3384.0: read-only syntax discovery found both completion and draft interfaces, plus the native usage-page opener
- Codex 26.1023.6621.0: the previously verified exact-hash mapping remains in the bundled signed catalog
- The current Codex process was not restarted or reloaded, and no real draft was sent or music played for these checks
- Synthetic adapter tests cover renamed exports, quote changes, missing/ambiguous interfaces, independent degradation, native navigation, draft preservation and account switching
- Confirmed Pro accounts without a five-hour limit hide that quota and cancel obsolete send/reset schedules; weekly usage, credits and completion reminders remain independent. This behavior was tested with fixtures, not a real Pro account

## Startup policy / 启动策略

No blanket version-number rejection. Base layout and independent reset reminders do not depend on draft/completion discovery
The usage opener is checked separately. Completion and sending are enabled separately only after their bindings and runtime shape checks pass
Missing or ambiguous composer assets disable sending, while verified completion events remain available
Unverified submission never falls back to guessed network requests or simulated Enter

启动时分别检查能力，不再用旧版本清单挡住整个界面
未识别的功能会在对应按钮提示中说明不可用，其余功能可继续使用
首次更新需退出正在使用的旧控制器并启动新版本；不会在运行中自动替换脚本或触发草稿发送

## Adapter updates / 适配更新

Every Start.cmd launch checks the fixed signed adapter catalog and the separate program catalog, with bounded network timeouts and sizes. Additional controller background checks retain their 12-hour cache and priority checks after client/capability changes
Ed25519 signatures are verified with the bundled public key, revisions cannot replace a newer verified catalog with an older one, and all local module hashes must match an entry
Only declarative export mappings are accepted. No remote scripts are evaluated
Offline, invalid or unavailable updates retain bundled/verified local data; the local syntax recognizer remains available

自动适配表用于解决可用接口的命名变化，不保证任意结构变更都能自行修复
维护者需验证新版本后发布新的签名表；更大的变化可能需要新版程序
Windows notifications, real Codex cold start, actual completed tasks and real multi-chat sending require manual acceptance separately

Full program updater / 完整程序更新: [docs/program-updates.md](https://github.com/HunDunJie/TibosGoodIdea/blob/main/docs/program-updates.md)
