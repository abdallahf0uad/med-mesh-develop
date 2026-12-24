# MedMesh

A medical record management application built with Expo and PouchDB for cross-platform offline-first functionality.

## Storage Architecture

MedMesh uses **PouchDB** for local data storage with platform-specific adapters:

- **Web**: IndexedDB for persistent browser storage
- **Mobile (iOS/Android)**: AsyncStorage for cross-platform compatibility

This architecture ensures consistent data behavior across all platforms while enabling offline functionality and synchronization between devices.

### Key Features

- **Offline-first**: All data is stored locally, works without network
- **Cross-platform**: Consistent behavior on web, iOS, and Android
- **Immutable records**: Medical records cannot be modified, new versions are created instead
- **Content-based deduplication**: Prevents duplicate records via content hashing
- **Device sync**: Seamless synchronization between medical devices
- **Session lock**: Sign-in persists across restarts and re-locks after a period in the background, with password (and biometric when available) unlock
- **Encrypted backup & restore**: Export all local profiles, patients and medical records as a passphrase-encrypted backup and restore (merge) it on any device

## Quick Start

```bash
# Install dependencies
npm install

# Start agent (systemd user unit)
make agent

# Start Expo
npm start
```

## Run checks locally

```bash
npm run typecheck   # npx tsc --noEmit
npm run lint        # npx expo lint
npm test            # jest (auth, encryption, storage paging, dates/validation, sync, list screens)
npx expo export --platform web   # web export smoke build
```

CI runs the same four commands on pushes to `main` and on every pull request.

## Development

### Agent Harness (systemd + nix)

```bash
make agent           # Run pi in a systemd unit (interactive)
make app             # Start app server unit
make test            # Run tests in a transient unit
make logs            # Tail logs for app unit
make stop            # Stop app unit
NIX=0 make agent     # Disable nix wrapper
```

### Running Expo

```bash
npm start              # Start Expo
npm run web            # Start with web interface
npm run android          # Start with Android
npm run ios              # Start with iOS
```

### Testing

```bash
npm test                    # Run all tests
npm run test:unit           # Unit tests
npm run test:integration     # Integration tests
```

## Downloads & Live Demo

- **Android APK (internal build):** [med-mesh-v0.2.0.apk](https://github.com/abdallahf0uad/med-mesh-develop/releases/download/v0.2.0/med-mesh-v0.2.0.apk) — signed with the Android debug key, for internal testing.
- **Web demo:** **https://abdallahf0uad.github.io/med-mesh-develop/** (updated automatically on every push to `main`). Nearby peer discovery is Android-only on web; device-to-device sync runs on Android.

## Documentation

- **[SYNC.md](docs/SYNC.md)** - Device sync architecture, relay mode, and Nearby checklist
- **[AGENT_SYSTEMD.md](docs/AGENT_SYSTEMD.md)** - systemd + nix agent harness
- **[AGENTS.md](AGENTS.md)** - Issue tracking and development
- **[QUICK_START.md](docs/QUICK_START.md)** - Quick reference

## Issue Tracking

Track issues using the issues tracker:

```bash
./.pi/skills/issues-tracker/scripts/issues.js list
./.pi/skills/issues-tracker/scripts/issues.js show pouchdb-18
```

**See:** [AGENTS.md](AGENTS.md) for details

## Environment

The project uses `direnv` with `nix-direnv`. The `.envrc` activates `flake.nix` via `use flake`.

## Get Started

1. Ensure systemd user session is available
2. Install dependencies: `npm install`
3. Start agent: `make agent`
4. Start Expo: `npm start`

Happy coding! 🚀
