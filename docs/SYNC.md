# Device Sync (Nearby + Relay)

MedMesh sync exchanges patient and medical-record documents between two
devices using a small custom protocol on top of a pluggable transport.

## Architecture

- `src/sync/SyncEngine.ts` — protocol: hash exchange, data requests,
  batched document transfer, dedupe, immutable record rules, sync metadata
  and `syncStatus` updates. It has no knowledge of Bluetooth or UI.
- `src/sync/SyncService.ts` — application singleton holding the active
  transport and user id. `useSync` and all screens talk to this facade.
- Transports (`src/sync/transports/`):
  - `NearbyTransport.ts` — real `expo-nearby-connections` transport with
    JSON framing/chunking because Nearby payloads are capped at 32 KB.
  - `RelayClient.ts` — WebSocket client for the local development relay.
  - `InMemoryTransport.ts` — Jest-only pair of linked transports.

Only shareable document types are exchanged: `patient` and `medical_record`.
User/credential documents and sync metadata stay local to each device.
Records are deduplicated by content hash; receiving an existing local record
flips its UI status to `synced` in place instead of creating a second copy.

## Tests

```bash
npm test -- tests/jest/sync-engine.test.ts tests/jest/sync-transport.test.ts
```

`sync-engine.test.ts` uses two real PouchDB memory databases and verifies
bidirectional transfer, synced badges, metadata, idempotency, dedupe, send
failure, timeout and mid-sync disconnect.

## Relay mode (phone + emulator, no Bluetooth)

The relay lets a physical Android phone and an emulator use the real
`SyncEngine` over localhost via `adb reverse`.

1. Start the relay on the development machine:

   ```bash
   npm run sync:relay
   ```

2. Forward port 8787 on each device:

   ```bash
   adb -s <phone-serial> reverse tcp:8787 tcp:8787
   adb -s emulator-5554 reverse tcp:8787 tcp:8787
   ```

3. Build/run the app with relay mode enabled:

   ```bash
   EXPO_PUBLIC_SYNC_TRANSPORT=relay \
   EXPO_PUBLIC_SYNC_RELAY_URL=ws://127.0.0.1:8787 \
   npx expo start
   ```

   For a release APK on Windows PowerShell:

   ```powershell
   $env:EXPO_PUBLIC_SYNC_TRANSPORT = "relay"
   $env:EXPO_PUBLIC_SYNC_RELAY_URL = "ws://127.0.0.1:8787"
   cd android
   .\gradlew.bat assembleRelease
   ```

4. Open the app on both devices. Each device advertises itself to the relay;
   both appear under Nearby Devices on the Sync screen. Connect, then tap
   **Sync Now**. The default build (without the env vars) uses real Nearby.
   The Android config plugin in `scripts/with-android-cleartext-loopback.js`
   permits cleartext only for `127.0.0.1`/`localhost` so `adb reverse` works
   in release builds; other hosts still require HTTPS/WSS.

## Two physical Android devices (Nearby radio checklist)

The Nearby transport uses Google Play Services Nearby Connections
(`play-services-nearby:19.3.0`) with `Strategy.P2P_CLUSTER`.

1. Install the default build on both Android devices (Google Play Services
   installed and updated).
2. Enable Bluetooth and Location on both devices, keep both devices unlocked
   and within a few meters.
3. Grant Nearby/Bluetooth/Location permissions when prompted.
4. Log in on both devices (e.g. doctor with patient data on one, patient on
   the other).
5. Open **Sync** (via the header **Connect** or dashboard **Sync Devices**),
   wait for the other device to appear under Nearby Devices, tap **Connect**,
   then **Sync Now**.
6. Verify patients and medical records appear on the other device, record
   badges show `Synced`, and a repeated sync transfers 0 records.
