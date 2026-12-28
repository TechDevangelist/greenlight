> **Unofficial TechDevangelist build**
>
> This fork is maintained by TechDevangelist and is **not an official UnknownSKL Greenlight release**.
> It combines the ARM64/Odin 2 Portal/ArmadaOS work, selected community fixes, optional FSR 1.0,
> selectable UI scaling, and Lossless Scaling/LSFG-VK integration. It is not endorsed or supported
> by UnknownSKL or Microsoft. Use the official project at
> [unknownskl/greenlight](https://github.com/unknownskl/greenlight) for upstream releases.

[![Latest build](https://img.shields.io/github/v/release/techdevangelist/greenlight?display_name=tag&label=latest%20build&color=blue)](https://github.com/techdevangelist/greenlight/releases/latest)

# Greenlight

[![Build/release](https://github.com/unknownskl/greenlight/actions/workflows/build.yml/badge.svg)](https://github.com/unknownskl/greenlight/actions/workflows/build.yml)

[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=unknownskl_greenlight&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=unknownskl_greenlight)
[![Lines of Code](https://sonarcloud.io/api/project_badges/measure?project=unknownskl_greenlight&metric=ncloc)](https://sonarcloud.io/summary/new_code?id=unknownskl_greenlight)
[![Vulnerabilities](https://sonarcloud.io/api/project_badges/measure?project=unknownskl_greenlight&metric=vulnerabilities)](https://sonarcloud.io/summary/new_code?id=unknownskl_greenlight)
[![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=unknownskl_greenlight&metric=sqale_rating)](https://sonarcloud.io/summary/new_code?id=unknownskl_greenlight)

Greenlight is an open-source client for xCloud and Xbox home streaming made in Javascript and Typescript. The client is an application wrapper around [xbox-xcloud-player](https://github.com/unknownskl/xbox-xcloud-player).
The application runs on Linux, macOS, Windows and Steam Deck.

_DISCLAIMER: Greenlight is not affiliated with Microsoft, Xbox or Moonlight. All rights and trademarks are property of their respective owners._

## Credits and acknowledgments

- **[UnknownSKL](https://github.com/unknownskl)** — original Greenlight project and maintainer.
- **[IU5GAL](https://github.com/iu5gal)** — pending upstream fixes, stream resolution support,
  UI/i18n improvements, controller fixes, token refresh reliability, catalog reliability, and
  the personal-build release workflow.
- **[vishalrao8](https://github.com/vishalrao8)** — controller numbering in Settings → Input.
- **[davidcollom](https://github.com/davidcollom)** — xCloud library/catalog improvements and
  reliability fixes.
- **[Geocld/XStreaming](https://github.com/Geocld/XStreaming)** — reference implementation
  for FSR 1.0 and frame-generation concepts. Greenlight uses independent WebGPU integration
  and does not bundle Lossless Scaling DLLs or models.
- **[ZeroFGLabs/ZeroFG](https://github.com/ZeroFGLabs/ZeroFG)** — optional open-source Vulkan
  frame-generation backend for systems without LSFG-VK. ZeroFG remains opt-in and is integrated
  only where a native Vulkan bridge is available.
- **[igawa6/peanuts-native](https://github.com/igawa6/peanuts-native)** — reference for
  LSFG-first/ZeroFG-fallback backend selection, FSR/SGSR upscaler choices, and optional user
  controls. Its GPL-licensed native implementation is not copied into this MIT-forked project.

## Features

- Stream video and audio from the Xbox One and Xbox Series
- Support for gamepad controls
- Supports rumble on xCloud
- Keyboard controls
- Built-in online friends list

<img src="images/main.png" width="400" /> <img src="images/stream.png" width="400" />

## Install

### Install from Flathub:
[Install on Flathub](https://flathub.org/apps/details/io.github.unknownskl.greenlight)

### Download pre-compiled binaries:
[Latest releases can be found here](https://github.com/unknownskl/greenlight/releases).

The V2 build workflow also produces a Linux ARM64 (`aarch64`) AppImage. Download
the `greenlight-linux-arm64.AppImage` artifact from a successful GitHub Actions
run, or the `*-arm64.AppImage` asset from a V2 release. It is intended for
ARM64 devices; use the existing x86-64 build for standard Steam Deck hardware.
Make the AppImage executable (`chmod +x Greenlight-*-arm64.AppImage`) before
launching it. AppImages may require FUSE on the device.

### Compile from source

See [Local development](#local-development).

## Keyboard controls

Keys are mapped as following by default:

    Dpad: Keypad direction controls
    Buttons: A, B, X, Y, Backspace (Mapped as B), Enter (Mapped as A)
    Nexus (Xbox button): N
    Left Bumper: [
    Right Bumper: ]
    Left Trigger: -
    Right Trigger: =
    View: V
    Menu: M

## Streaming stats

During the stream you can show debug statistics that contain extra data about the buffer queues and other information. To bring this up you can press `~` on your keyboard.

At the bottom-left you can see the status (although not always accurate). At the top-right you can find the FPS of the video and audio decoders including the latency. At the bottom-right you can find debug information about the buffer queues and other information that is useful for debugging purposes.

When possible always provide this information with your issue, if it is related.

## Online friends list

The application also provides a way to see which of your friends are online. This can be useful when you want to quickly check if anyone is online to play with :)

## Steam Deck Setup

This application is reported to be working on the Steam Deck with some small bugs and side-effects. You can map one of the Steam Deck back buttons to the 'N' key to simulate the Xbox button.

## Optional launch arguments

| Argument | Description |
|----------|--------------|
| --fullscreen | Starts the application in fullscreen |
| --connect=<value> | Will start stream once the user is authenticated. |

For console use `F000000000000000` format and for xCloud use `xcloud_<title>`.

## To close the application

Click on the Xbox logo at the top-left. It will ask you to confirm to close the window.

## Local Development

### Requirements

- NodeJS ([https://nodejs.org/](https://nodejs.org/))
- Yarn ([https://yarnpkg.com/](https://yarnpkg.com/))

### Steps to get up and running

Clone the repository:

    git clone https://github.com/TechDevangelist/greenlight.git
    cd greenlight

Install dependencies:

    yarn

Run development build:

    yarn desktop dev

Create production build:

    yarn desktop build

## Translations

Want to help out with new translations? Help us on [Poeditor.com](https://poeditor.com/join/project/9SfHRQDbfN)

## Changelog

See [changelog](https://unknownskl.github.io/greenlight/docs/desktop/changelog).
