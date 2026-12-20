# AudioTrim

## 1. Project Overview

AudioTrim is a simple, lightweight, browser-based audio editing tool
focused on detecting and removing silent sections from audio recordings.

The application must run entirely on the client side and be deployable
to Vercel as a static website.

Prioritize simplicity, performance, usability, and maintainability.

## 2. Tech Stack

- React
- Vite
- TypeScript
- Tailwind CSS
- WaveSurfer.js
- WaveSurfer.js Regions Plugin
- FFmpeg.wasm
- Vercel

Use Web Audio API only when necessary.

## 3. Core Features

### Audio Import

- Support drag-and-drop and file selection.
- Support MP3, WAV, M4A, and FLAC where supported.
- Display file name, file size, and audio duration.
- Process files locally in the browser.

### Audio Waveform

- Display the actual audio waveform using WaveSurfer.js.
- Display a timeline with timestamps.
- Support zoom in and zoom out.
- Support horizontal scrolling for long recordings.
- Support play, pause, and seek.
- Display the current playback position.

### Silence Detection

- Automatically detect silent sections using FFmpeg.wasm.
- Use the FFmpeg silencedetect filter.
- Allow users to configure:
  - Silence threshold in dB.
  - Minimum silence duration.
  - Padding before and after audible sections.
- Highlight detected silent sections on the waveform.
- Allow users to review detected sections before removing them.

Default settings:

- Silence threshold: -40 dB.
- Minimum silence duration: 1 second.
- Padding: 200 milliseconds on each side.

### Audio Editing

- Allow users to select audio regions manually.
- Allow users to adjust region start and end positions.
- Allow users to delete selected regions.
- Allow users to exclude detected regions from removal.
- Allow users to remove all detected silent sections.
- Support undo and redo for region changes.
- Preserve the original audio file.
- Join remaining audio sections without unwanted gaps.

### Audio Preview

- Allow users to listen to the original audio.
- Allow users to preview the edited audio before exporting.
- Display original duration.
- Display edited duration.
- Display total removed duration.

### Audio Export

- Support MP3 and WAV output.
- Export the final edited audio using FFmpeg.wasm.
- Allow users to download the processed audio file.
- Preserve the original sample rate and channels where possible.
- Avoid unnecessary repeated audio encoding.

## 4. UI/UX Requirements

- Use a clean, modern, minimalist interface.
- Use a single-page application layout.
- Prioritize desktop usability and support mobile layouts.
- Make the waveform the main focus of the interface.
- Use blue for audible waveform sections.
- Use translucent red overlays for sections marked for removal.
- Clearly distinguish selected regions from detected silence.
- Provide understandable loading and processing indicators.
- Display actionable error messages.
- Disable unavailable actions during processing.
- Avoid unnecessary animations, decorative elements, and text.
- Do not add features unrelated to audio trimming.

The main workflow should be:

1. Select an audio file.
2. View the waveform.
3. Detect silent sections.
4. Review and adjust removal regions.
5. Preview the edited audio.
6. Export and download.

## 5. Architecture

The application must be 100% client-side.

Do not introduce:

- Backend servers.
- Serverless functions.
- Databases.
- Authentication.
- Docker.
- Next.js.
- External audio processing APIs.
- Cloud file storage.

Use a simple feature-based folder structure:

src/
  components/
  features/
    audio-editor/
      components/
      hooks/
      services/
      utils/
      types/
  lib/
  App.tsx
  main.tsx

Avoid overengineering and unnecessary abstraction.

## 6. Performance Requirements

The application is intended to process long audio recordings.

- Avoid decoding the same audio file multiple times.
- Avoid unnecessary copies of audio buffers.
- Use precomputed waveform peaks where appropriate.
- Lazy-load FFmpeg.wasm when needed.
- Reuse the FFmpeg instance when possible.
- Keep expensive audio processing off the main UI thread.
- Show processing progress or an indeterminate loading state.
- Allow users to cancel long-running processing tasks.
- Clean up temporary FFmpeg files after processing.
- Revoke unused object URLs.
- Remove unused event listeners.
- Destroy WaveSurfer instances when no longer needed.
- Release references to unused audio buffers.
- Handle browser memory limitations gracefully.
- Do not claim unlimited file-size support.

Start with the single-threaded FFmpeg.wasm core.

Only introduce multi-threading when necessary and configure
the required COOP and COEP headers correctly.

## 7. Privacy Requirements

- Never upload audio files to external servers.
- Never modify the original file.
- Audio processing must happen locally in the browser.
- Do not collect audio content or file metadata through analytics.
- Do not require user registration.

## 8. Coding Standards

- Use TypeScript strict mode.
- Avoid using `any` unless explicitly justified.
- Use React functional components and hooks.
- Separate UI components from audio processing logic.
- Keep components small and focused.
- Use descriptive variable and function names.
- Prefer native browser APIs when appropriate.
- Avoid unnecessary dependencies.
- Avoid duplicated logic.
- Handle errors explicitly.
- Use English for source code, comments, and UI text.
- Comment complex logic only when necessary.
- Use stable and compatible dependency versions.

## 9. Testing Requirements

Test the following scenarios:

- Importing valid audio files.
- Importing unsupported or corrupted files.
- Audio playback and seeking.
- Silence detection at different thresholds.
- Manual region selection.
- Overlapping removal regions.
- Silence at the beginning and end of a recording.
- Completely silent audio files.
- Audio files without silence.
- Undo and redo.
- Exporting edited audio.
- Cancelling audio processing.
- Loading another file after editing.
- Processing long recordings without freezing the UI.

Use generated test audio with known silence intervals to verify
detection and exported audio duration.

Always verify:

- TypeScript type checking.
- ESLint.
- Production build.
- Core functionality.

Do not consider the implementation complete if core functionality
is mocked, incomplete, or not connected to the UI.

## 10. Deployment

Deploy the application to Vercel.

- Framework preset: Vite.
- Build command: npm run build.
- Output directory: dist.
- No backend or Vercel Functions required.
- Ensure WebAssembly assets and Web Workers load correctly
  in the production environment.

## 11. Development Principles

- Keep the solution as simple as possible.
- Focus on the core audio trimming workflow.
- Do not add features that were not requested.
- Do not introduce architectural complexity without justification.
- Prefer maintainable solutions over clever implementations.
- Verify existing code before making changes.
- Do not overwrite unrelated user changes.
- Do not perform destructive Git operations.
- Do not commit or push changes unless explicitly requested.

Before implementing a feature, understand the requirements,
choose the simplest appropriate approach, and verify the result.
