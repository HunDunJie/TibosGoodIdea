# Tibo’s Good Idea 0.8.0-rc.30

## 中文

- 修复 Codex 26.1209.2770.0 采用新版侧边栏时，TiBo 启动成功却没有底栏的问题。新版侧边栏保持原位，功能按钮和额度显示在窗口右下角。旧版独立图标导航条仍可移到底部。
- 适配新版账户和编辑器状态。已在实际窗口确认两项额度、四个按钮、原生编辑器识别及任务状态读取。没有发送草稿、消耗重置次数、播放声音或执行关机。

rc.29 用户请在手头工作完成后完全退出 Codex，再从 TiBo 的 `Start.cmd` 启动。若 rc.28 无法识别客户端，或使用 rc.27 及更早版本，请手动升级一次。退出 Codex 和 TiBo 托盘，将原 TiBo 目录改名备份，解压 Windows 完整包到原路径。只从备份复制 `config.local.json` 和 `data` 目录，再运行 `Start.cmd`。

## English

- Fixes a missing bar after successful startup on Codex 26.1209.2770.0 with the new sidebar. Controls and quotas appear at the bottom right. The sidebar stays in place. Older layouts with a separate icon rail retain their bottom navigation.
- Updates account and editor detection. A live window confirmed both quotas, all four controls, composer detection and task status. No messages were sent, resets consumed, audio played or shutdown triggered.

On rc.29, finish your work, exit Codex fully and run TiBo’s `Start.cmd`. If rc.28 cannot identify the client, or you use rc.27 or earlier, upgrade manually once. Exit Codex and the TiBo tray, rename the old folder as a backup, extract the complete Windows package to the original path, copy only `config.local.json` and `data` from the backup and run `Start.cmd`.

## 日本語

- Codex 26.1209.2770.0 の新しいサイドバーで、起動後にボトムバーが表示されない問題を修正しました。サイドバーはそのままに、操作ボタンと使用枠を右下に表示します。独立したアイコンバーがある旧レイアウトでは従来の下部ナビゲーションを維持します。
- アカウントと入力欄の検出を更新しました。実際のウィンドウで両方の使用枠、4 個のボタン、入力欄の認識とタスクの状態を確認しました。実際の送信、リセット回数の消費、音声再生、シャットダウンは行っていません。

rc.29 では、作業を終えて Codex を完全に終了し、TiBo の `Start.cmd` を実行してください。rc.28 で Codex を識別できない場合や rc.27 以前を使用中の場合は、一度手動で更新してください。Codex と TiBo のトレイアプリを終了し、元のフォルダーを改名してバックアップします。Windows 版の完全パッケージを元の場所に展開し、バックアップから `config.local.json` と `data` だけをコピーして `Start.cmd` を実行します。
