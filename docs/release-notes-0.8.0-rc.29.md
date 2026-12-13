# Tibo’s Good Idea 0.8.0-rc.29

## 中文

- 适配 Microsoft Store 版 Codex 26.1209.2770.0。修复界面资源拆到 `webview.asar` 后，TiBo 无法识别客户端、检查更新或加载原生功能的问题。旧版单文件结构仍然支持。
- 更新额度重置页、聊天导航、草稿读取和原生发送的识别方式。编辑器被锁定、草稿为空或目标不明确时跳过发送。
- 刷新提醒和定时发送继续同时考虑 5 小时与每周额度。若两项额度到 05:00 才都恢复，最早 05:03 执行。发送前还会重新确认额度可用。

**升级方式**　若 rc.28 无法识别新版 Codex，或正在使用 rc.27 及更早版本，请手动升级一次。退出 Codex 和 TiBo 托盘，将原 TiBo 目录改名备份，解压 Windows 完整包到原路径。只从备份复制 `config.local.json` 和 `data` 目录，再运行 `Start.cmd`。请保留新包的公钥、启动文件和版本记录。

已在隔离浏览器中加载本机 Codex 的真实界面模块，检查了功能接口和额度重置接口。未连接已登录会话，未发送真实草稿、消耗重置次数、播放声音或执行关机。

## English

- Supports Microsoft Store Codex 26.1209.2770.0. TiBo now recognizes the renderer in a separate `webview.asar` for update checks and native features. Older single-archive builds remain supported.
- Restores discovery of the reset page, chat navigation, stored drafts and native submission. TiBo skips locked editors, empty drafts and ambiguous targets.
- Reminders and scheduled sends still wait three minutes after both the five-hour and weekly quotas recover. Sending requires a fresh quota check.

**Upgrade**　If rc.28 cannot identify Codex, or if you use rc.27 or earlier, upgrade manually once. Exit Codex and the TiBo tray, rename the old TiBo folder as a backup and extract the full Windows package to the original path. Copy only `config.local.json` and `data` from the backup, then launch `Start.cmd`. Keep the new public key, startup files and version records.

An isolated browser loaded the installed renderer modules and checked feature and reset interfaces. Testing did not attach to a signed-in session, send real messages, consume resets, play audio or shut down the computer.

## 日本語

- Microsoft Store 版 Codex 26.1209.2770.0 に対応しました。画面のリソースが `webview.asar` に分離された後も、クライアントの識別、更新の確認、ネイティブ機能の読み込みができるようになりました。従来の構成も引き続きサポートします。
- リセット画面、チャットの移動、下書きの読み込み、送信処理の検出を修正しました。入力欄がロック中の場合、下書きが空の場合、送信先を特定できない場合は送信を見送ります。
- 通知と予約送信は従来どおり、5 時間枠と週間枠の両方が利用可能になってから 3 分後に実行します。送信前に残量を再確認します。

**更新方法**　rc.28 で Codex を識別できない場合、または rc.27 以前をお使いの場合は、一度手動で更新してください。Codex と TiBo のトレイアプリを終了し、元のフォルダーを改名してバックアップします。Windows 版の完全パッケージを元の場所に展開し、バックアップから `config.local.json` と `data` だけをコピーして、`Start.cmd` を実行します。公開鍵、起動ファイル、バージョン情報は新しいものを使用してください。

隔離したブラウザーで、インストール済みの Codex の画面モジュールとリセット用の関数を確認しました。ログイン中のセッションへの接続、実際の送信、リセット回数の消費、音声再生、シャットダウンは行っていません。
