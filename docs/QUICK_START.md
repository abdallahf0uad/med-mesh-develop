# MedMesh Quick Reference

## Common Commands

```bash
# Agent harness (systemd + nix)
make agent
make app
make test
make playwright
make logs
make stop

# Expo
npm start
npm run web
npm run android
npm run ios

# Testing
npm test
npm run test:unit
npm run test:integration

# Issue Tracking
./.pi/skills/issues-tracker/scripts/issues.js list
./.pi/skills/issues-tracker/scripts/issues.js show pouchdb-18
```

## Typical Workflow

### Code with Agent

```bash
# Start interactive agent
make agent

# Start app server
make app

# Run tests on demand
make test
```

### Start Expo to View App

```bash
npm start
# or
npm run web
```

## Agent Harness (systemd + nix)

```bash
make agent                       # Interactive pi session
make app                         # App server unit
make test                        # Tests in transient unit
make playwright                  # Playwright tests
make logs                        # Tail logs for app unit
make stop                        # Stop app unit
NIX=0 make agent                 # Disable nix wrapper
```

### Advanced Usage

```bash
# Run a custom command in a transient unit
make run CMD="npm run test:unit"

# Direct harness usage
./scripts/agentctl.sh start -- --name=app --cmd="npm start" --port=EXPO:19000 --nix
./scripts/agentctl.sh logs -- --name=app
```

## Environment Variables

**In `.envrc`:**
- `use flake` (requires `nix-direnv`)

## Troubleshooting

**systemd unit status/logs**
```bash
./scripts/agentctl.sh status -- --name=app
./scripts/agentctl.sh logs -- --name=app
```

**Tests failing?**
```bash
npm run test:unit
npm run test:unit -- --help
```

## Documentation

- [README.md](../README.md) - Project overview
- [AGENT_SYSTEMD.md](AGENT_SYSTEMD.md) - systemd + nix harness
- [AGENTS.md](../AGENTS.md) - Issue tracking
