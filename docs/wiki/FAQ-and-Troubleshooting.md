# FAQ and Troubleshooting

## Why did I see `SSL: CERTIFICATE_VERIFY_FAILED` or `SEC_E_UNTRUSTED_ROOT`?
This happens on Windows when your system date/time is out of sync or when a VPN, proxy, or antivirus HTTPS scanner intercepts TLS certificates.
- Open **Windows Settings > Time & language > Date & time** and click **Sync now**.
- Temporarily disable HTTPS scanning in your antivirus or exclude `youtube.com`, `googlevideo.com`, and `crates.io`.

## Why did `cargo: program not found` appear after installing Rust?
Close and reopen your PowerShell terminal so Windows loads the updated `PATH`, or run `.\run-desktop.ps1` from the project root.

## Do I need to compile Rust every time I want to open OmniSave?
No. Run `pnpm build` once to create a standalone executable (`src-tauri/target/release/tubepulse.exe`) and Windows installer. After that, double-click the app to open it instantly.

## Why did my browser preview (`pnpm run ui:dev`) say `invoke` is unavailable?
`pnpm run ui:dev` only starts the frontend web preview in your browser. Use `pnpm dev` (or `.\run-desktop.ps1`) to launch the native desktop window connected to the Rust backend.
