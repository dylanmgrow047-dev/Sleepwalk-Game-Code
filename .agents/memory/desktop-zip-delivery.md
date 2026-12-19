---
name: Sleepwalk Desktop Zip Delivery
description: Deliver updated Intel macOS Moddable zip builds by pushing to DOWNLOAD_MAC_GAME/ on GitHub instead of presenting zip cards in chat.
---

Deliver the updated Intel macOS Moddable Edition zip (`Sleepwalk-macOS-Intel-Moddable.zip`, keeping it under GitHub's 100 MiB per-file limit) by placing it in `DOWNLOAD_MAC_GAME/Sleepwalk-macOS-Intel-Moddable.zip` and pushing to `origin` (`main`) on GitHub instead of calling `presentAsset` in chat.

**Why:** The user explicitly asked to push the zip file to GitHub in an easily findable folder (`DOWNLOAD_MAC_GAME/`) rather than handing it over via chat download cards.
**How to apply:** Whenever rebuilding or updating the Intel macOS Moddable zip for Sleepwalk, copy it to `DOWNLOAD_MAC_GAME/Sleepwalk-macOS-Intel-Moddable.zip`, commit, and push to GitHub `origin` `main`. Keep `Sleepwalk-macOS-Intel-Moddable.zip` under 100 MiB (currently ~88.5 MiB with Electron v31.7.7 Intel x64 and non-English locales stripped).
