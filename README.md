# SarkoCut v8.0 Pro Studio (8.0.0) — Developed by WOALID

Professional timeline video editor for Windows 10/11 64-bit (original implementation, CapCut-inspired workflow — no CapCut code/assets/branding). Edit iPhone 4K/HEVC video, export with **no watermark**.

## Install / Run
- **Installer:** run `SarkoCut-Setup-8.0.0.exe` — creates Desktop + Start Menu shortcuts.
- **Portable:** extract `SarkoCut-Windows-v8.0.zip`, double-click `SarkoCut.exe`.
- Unsigned build: SmartScreen → More info → Run anyway.
- Fully self-contained: FFmpeg and the offline Whisper caption engine + tiny model are bundled. No internet, Python, or FFmpeg install needed.

## Features
- CapCut-grade dark UI: left dock (Media/Audio/Text/Stickers/Effects/Transitions/Filters/Adjustments/Captions/Templates), preview canvas with transform box (drag/resize/rotate), right inspector (Video/Audio/Speed/Animation/Adjust), multi-track timeline (lock/hide/mute, magnetic snap, ripple delete, compound, right-click menu, shortcuts)
- Playback/seek/frame-step (`,` `.`) with synced timecode overlay, transport and red playhead; live preview filters/transforms/keyframes
- Auto H.264 proxy preview for HEVC/4K/large files; export from original quality
- Chroma key, masks, speed curve editor, animations, keyframes, color grading + HSL, denoise/vocal isolation/voice changer
- **Auto Captions: real offline speech-to-text** (bundled whisper.cpp + ggml-tiny model; English/Bengali/Hindi/Spanish), plus .srt import/export and manual caption editing. Tiny model = fast but basic accuracy.
- Export: 480p–4K, 24/30/60 fps, H.264/HEVC, MP4/MOV, MP3 audio-only, bitrate control, zero watermark
- **Hardware encoding:** NVENC (NVIDIA) / QuickSync (Intel) / AMF (AMD) auto-detected with a real test encode, automatic CPU fallback
- Crash recovery: unsaved session prompt on next launch; autosave + `.sarkocut` project files
- **v8.0 Pro Studio:** system stats (CPU/RAM/platform) and cache manager (proxies/captions/assets sizes + clear), timestamped project snapshots, recent projects, text-to-speech to WAV (Windows SAPI voices by name/culture, macOS `say`, Linux `espeak-ng` if installed), FFmpeg scene detection, project archive collection (project + copied media + manifest), GitHub update check, optional post-export sleep/shutdown (only after you confirm), second-display preview window, and screen capture via the system picker / desktop capturer

## Known limits
- Speed-curve export uses curve-average speed (preview is fully variable)
- Auto Cutout is green-screen chroma keying, not AI background removal
- Unsigned: SmartScreen warning on first run
- Text-to-speech voices depend on the voices installed in your operating system; on Linux it needs `espeak-ng` installed

## Updates
Every future SarkoCut update is pushed to this GitHub repository (bajeaje840-a11y/SarkoCut, main branch). The in-app update check reads the latest GitHub release (v8.0.0 is the current version).

## Build
`npm install && npm run pack:win` (portable) or `npm run dist:win` (NSIS installer).
Audit tests: `node test/audit-test.js`, Electron UI audit: `electron test/ui-audit.js`.
