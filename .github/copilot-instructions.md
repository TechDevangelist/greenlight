# Greenlight repository instructions

## Project identity

- This repository is a **TechDevangelist unofficial fork** of Greenlight.
- `main-techdevangelist` is the default and protected branch.
- Preserve upstream attribution and never present the fork as an official UnknownSKL or Microsoft release.
- The fork is for ARM64/Odin 2 Portal/ArmadaOS, ARM64 Steam/Gamescope, and Xbox streaming compatibility work.

## Build and validation

- Use GitHub Actions for builds. Do not add local package builds as the normal workflow.
- Use focused local tests for quick validation.
- V2 tests and ARM64 build checks matter for handheld releases.
- V3 web, Flatpak, Windows, and Ubuntu Electron builds are supported paths; macOS Electron jobs are intentionally disabled in the workflow until hosted runner capacity is reliable.
- Run docs builds locally for docs changes.

## Branches and releases

- Target `main-techdevangelist` for PRs and new maintenance work.
- Keep macOS disabled unless the runner and signing situation is explicitly restored.
- Every GitHub release must state that it is unofficial and independent.
- GitHub tags use the fork/release pattern `v2.5.0-techdevangelist.YYYYMMDD` or a clearly marked equivalent.
- Do not bundle Lossless Scaling DLLs, models, or extracted third-party shaders.

## ARM64 handheld launch

- Preserve Vela environment assignments from Steam.
- Preserve existing Steam launch options.
- The known good launch pattern includes `env -u LD_PRELOAD`, Vulkan/ANGLE, fullscreen, private fontconfig, and 1.5 UI scaling.
- Do not treat a missing process tracker entry or a Gamescope focus reorder as proof of a root cause.
- Avoid disrupting a live stream or terminating Greenlight/Steam/gamescope during active diagnostics.

## Optional enhancements

- FSR 1.0 must remain opt-in and default off.
- Native-resolution streams should not receive artificial reconstruction; RCAS/sharpening or passthrough is preferable.
- Frame generation must remain opt-in.
- Auto-detect user-owned Lossless Scaling installations in Steam library paths and Decky LSFG-VK:
  - `~/.local/share/Steam/steamapps/common/Lossless Scaling`
  - `~/.steam/steam/steamapps/common/Lossless Scaling`
  - Steam `libraryfolders.vdf` locations
  - `~/.local/lib/liblsfg-vk-layer.so`
  - `~/.local/share/vulkan/implicit_layer.d/VkLayer_LSFGVK_frame_generation.json`
  - `~/.config/lsfg-vk/conf.toml`
- A Decky plugin/config/layer installation is authoritative. Do not require or create `~/.lsfg` if Decky installed the layer without it.
- ZeroFG support is optional and native/Vulkan-bridge based; do not treat a source checkout or library path as proof that frame generation is usable.
- Backend order should be LSFG first, then ZeroFG, only when the matching native implementation is available.
- Preserve third-party licenses and attribution for ZeroFG and Peanuts Native; do not copy GPL/AGPL implementation code into this MIT-forked desktop codebase.

## Code conventions

- Keep changes surgical and preserve existing behavior.
- Add focused tests for behavior changes.
- Do not commit credentials, private profile URLs, settings backups, or downloaded AppImages.
- Use existing i18n keys and localization patterns.
